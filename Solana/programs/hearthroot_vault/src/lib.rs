use anchor_lang::prelude::*;
use anchor_lang::solana_program::{
    ed25519_program,
    sysvar::instructions::{
        load_current_index_checked, load_instruction_at_checked, ID as INSTRUCTIONS_SYSVAR_ID,
    },
};
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

declare_id!("J5UXpvXnBHzptRiyj6qsmXYTWQaHx6BmYW62zfE3wdQM");

/// Canonical message length:
/// program_id (32) + vault_config (32) + recipient_owner (32)
/// + amount (8) + nonce (8) + expiry_unix (8) + account_id_hash (32) = 152 bytes.
pub const CLAIM_MESSAGE_LEN: usize = 152;
pub const OUTFLOW_WINDOW_SECONDS: i64 = 3600;
pub const DAILY_OUTFLOW_WINDOW_SECONDS: i64 = 86400;

#[program]
pub mod hearthroot_vault {
    use super::*;

    pub fn initialize_vault(
        ctx: Context<InitializeVault>,
        signer_pubkey: [u8; 32],
        max_claim_per_tx: u64,
        hourly_outflow_cap: u64,
        daily_outflow_cap: u64,
    ) -> Result<()> {
        require!(max_claim_per_tx > 0, VaultError::InvalidConfig);
        require!(
            hourly_outflow_cap >= max_claim_per_tx,
            VaultError::InvalidConfig
        );
        require!(
            daily_outflow_cap >= hourly_outflow_cap,
            VaultError::InvalidConfig
        );

        let clock = Clock::get()?;
        let cfg = &mut ctx.accounts.vault_config;
        cfg.admin = ctx.accounts.admin.key();
        cfg.pending_admin = None;
        cfg.signer_pubkey = signer_pubkey;
        cfg.mint = ctx.accounts.mint.key();
        cfg.vault_authority_bump = ctx.bumps.vault_authority;
        cfg.paused = false;
        cfg.max_claim_per_tx = max_claim_per_tx;
        cfg.hourly_outflow_cap = hourly_outflow_cap;
        cfg.daily_outflow_cap = daily_outflow_cap;
        cfg.window_start_unix = clock.unix_timestamp;
        cfg.window_outflow = 0;
        cfg.daily_window_start_unix = clock.unix_timestamp;
        cfg.daily_window_outflow = 0;
        cfg.total_deposited = 0;
        cfg.total_claimed = 0;

        Ok(())
    }

    pub fn deposit(
        ctx: Context<Deposit>,
        amount: u64,
        account_id_hash: [u8; 32],
    ) -> Result<()> {
        require!(!ctx.accounts.vault_config.paused, VaultError::VaultPaused);
        require!(amount > 0, VaultError::InvalidAmount);

        token::transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.user_token_account.to_account_info(),
                    to: ctx.accounts.vault_token_account.to_account_info(),
                    authority: ctx.accounts.user.to_account_info(),
                },
            ),
            amount,
        )?;

        let cfg = &mut ctx.accounts.vault_config;
        cfg.total_deposited = cfg
            .total_deposited
            .checked_add(amount)
            .ok_or(VaultError::MathOverflow)?;

        emit!(DepositEvent {
            user: ctx.accounts.user.key(),
            account_id_hash,
            amount,
            timestamp: Clock::get()?.unix_timestamp,
        });

        Ok(())
    }

    /// Withdraws $HEARTH from the Vault PDA using a backend KMS-signed Ed25519 voucher.
    /// Client transaction MUST place the Ed25519Program verify instruction immediately before this instruction.
    pub fn claim(
        ctx: Context<Claim>,
        amount: u64,
        nonce: u64,
        expiry_unix: i64,
        account_id_hash: [u8; 32],
    ) -> Result<()> {
        let cfg = &mut ctx.accounts.vault_config;
        require!(!cfg.paused, VaultError::VaultPaused);
        require!(amount > 0, VaultError::InvalidAmount);
        require!(
            amount <= cfg.max_claim_per_tx,
            VaultError::ExceedsMaxClaimPerTx
        );

        let now = Clock::get()?.unix_timestamp;
        require!(now <= expiry_unix, VaultError::VoucherExpired);

        // Enforce hourly and 24-hour outflow circuit breakers (prevents tumbling window double-bursts).
        if now.saturating_sub(cfg.window_start_unix) >= OUTFLOW_WINDOW_SECONDS {
            cfg.window_start_unix = now;
            cfg.window_outflow = 0;
        }
        let next_outflow = cfg
            .window_outflow
            .checked_add(amount)
            .ok_or(VaultError::MathOverflow)?;
        require!(
            next_outflow <= cfg.hourly_outflow_cap,
            VaultError::HourlyOutflowCapExceeded
        );

        if now.saturating_sub(cfg.daily_window_start_unix) >= DAILY_OUTFLOW_WINDOW_SECONDS {
            cfg.daily_window_start_unix = now;
            cfg.daily_window_outflow = 0;
        }
        let next_daily_outflow = cfg
            .daily_window_outflow
            .checked_add(amount)
            .ok_or(VaultError::MathOverflow)?;
        require!(
            next_daily_outflow <= cfg.daily_outflow_cap,
            VaultError::DailyOutflowCapExceeded
        );

        // Build exact canonical message and verify preceding Ed25519Program instruction.
        let expected_msg = build_claim_message(
            &crate::ID,
            &cfg.key(),
            &ctx.accounts.recipient.key(),
            amount,
            nonce,
            expiry_unix,
            &account_id_hash,
        );
        verify_ed25519_ix(
            &ctx.accounts.instructions_sysvar,
            &cfg.signer_pubkey,
            &expected_msg,
        )?;

        cfg.window_outflow = next_outflow;
        cfg.daily_window_outflow = next_daily_outflow;
        cfg.total_claimed = cfg
            .total_claimed
            .checked_add(amount)
            .ok_or(VaultError::MathOverflow)?;

        let claim_nonce = &mut ctx.accounts.claim_nonce;
        claim_nonce.nonce = nonce;
        claim_nonce.recipient = ctx.accounts.recipient.key();
        claim_nonce.amount = amount;
        claim_nonce.claimed_at = now;

        let config_key = cfg.key();
        let signer_seeds: &[&[&[u8]]] = &[&[
            b"vault_authority",
            config_key.as_ref(),
            &[cfg.vault_authority_bump],
        ]];

        token::transfer(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.vault_token_account.to_account_info(),
                    to: ctx.accounts.recipient_token_account.to_account_info(),
                    authority: ctx.accounts.vault_authority.to_account_info(),
                },
                signer_seeds,
            ),
            amount,
        )?;

        emit!(ClaimEvent {
            recipient: ctx.accounts.recipient.key(),
            account_id_hash,
            amount,
            nonce,
            timestamp: now,
        });

        Ok(())
    }

    pub fn update_config(
        ctx: Context<AdminOnly>,
        new_signer_pubkey: Option<[u8; 32]>,
        new_max_claim_per_tx: Option<u64>,
        new_hourly_outflow_cap: Option<u64>,
        new_daily_outflow_cap: Option<u64>,
    ) -> Result<()> {
        let cfg = &mut ctx.accounts.vault_config;
        if let Some(signer) = new_signer_pubkey {
            cfg.signer_pubkey = signer;
        }
        if let Some(max_claim) = new_max_claim_per_tx {
            require!(max_claim > 0, VaultError::InvalidConfig);
            cfg.max_claim_per_tx = max_claim;
        }
        if let Some(cap) = new_hourly_outflow_cap {
            require!(cap >= cfg.max_claim_per_tx, VaultError::InvalidConfig);
            cfg.hourly_outflow_cap = cap;
        }
        if let Some(daily_cap) = new_daily_outflow_cap {
            require!(daily_cap >= cfg.hourly_outflow_cap, VaultError::InvalidConfig);
            cfg.daily_outflow_cap = daily_cap;
        }
        require!(
            cfg.hourly_outflow_cap >= cfg.max_claim_per_tx,
            VaultError::InvalidConfig
        );
        require!(
            cfg.daily_outflow_cap >= cfg.hourly_outflow_cap,
            VaultError::InvalidConfig
        );
        Ok(())
    }

    pub fn set_paused(ctx: Context<AdminOnly>, paused: bool) -> Result<()> {
        ctx.accounts.vault_config.paused = paused;
        Ok(())
    }

    /// Two-step admin rotation prevents accidental bricking via mistyped pubkey.
    pub fn propose_admin(ctx: Context<AdminOnly>, new_admin: Pubkey) -> Result<()> {
        require!(new_admin != Pubkey::default(), VaultError::InvalidConfig);
        ctx.accounts.vault_config.pending_admin = Some(new_admin);
        Ok(())
    }

    pub fn accept_admin(ctx: Context<AcceptAdmin>) -> Result<()> {
        let cfg = &mut ctx.accounts.vault_config;
        require!(
            cfg.pending_admin == Some(ctx.accounts.new_admin.key()),
            VaultError::UnauthorizedPendingAdmin
        );
        cfg.admin = ctx.accounts.new_admin.key();
        cfg.pending_admin = None;
        Ok(())
    }
}

pub fn build_claim_message(
    program_id: &Pubkey,
    vault_config: &Pubkey,
    recipient: &Pubkey,
    amount: u64,
    nonce: u64,
    expiry_unix: i64,
    account_id_hash: &[u8; 32],
) -> [u8; CLAIM_MESSAGE_LEN] {
    let mut msg = [0u8; CLAIM_MESSAGE_LEN];
    msg[0..32].copy_from_slice(program_id.as_ref());
    msg[32..64].copy_from_slice(vault_config.as_ref());
    msg[64..96].copy_from_slice(recipient.as_ref());
    msg[96..104].copy_from_slice(&amount.to_le_bytes());
    msg[104..112].copy_from_slice(&nonce.to_le_bytes());
    msg[112..120].copy_from_slice(&expiry_unix.to_le_bytes());
    msg[120..152].copy_from_slice(account_id_hash);
    msg
}

/// Inspects the immediately preceding Ed25519Program instruction (inline offsets layout)
/// and confirms it verified `expected_msg` under `expected_signer`.
fn verify_ed25519_ix(
    instructions_sysvar: &AccountInfo,
    expected_signer: &[u8; 32],
    expected_msg: &[u8; CLAIM_MESSAGE_LEN],
) -> Result<()> {
    let cur_idx = load_current_index_checked(instructions_sysvar)
        .map_err(|_| error!(VaultError::MissingEd25519Instruction))?;
    require!(cur_idx > 0, VaultError::MissingEd25519Instruction);

    let ix = load_instruction_at_checked((cur_idx - 1) as usize, instructions_sysvar)
        .map_err(|_| error!(VaultError::MissingEd25519Instruction))?;
    require!(
        ix.program_id == ed25519_program::ID,
        VaultError::InvalidEd25519Instruction
    );

    // Ed25519SignatureOffsets layout (16-byte header + 64-byte sig + 32-byte pubkey + message):
    // [0] num_signatures (u8) = 1
    // [1] padding (u8)
    // [2..4] sig_offset, [4..6] sig_ix_idx (=u16::MAX)
    // [6..8] pubkey_offset, [8..10] pubkey_ix_idx (=u16::MAX)
    // [10..12] msg_offset, [12..14] msg_size, [14..16] msg_ix_idx (=u16::MAX)
    let data = ix.data.as_slice();
    require!(data.len() >= 16, VaultError::InvalidEd25519Instruction);
    require!(data[0] == 1 && data[1] == 0, VaultError::InvalidEd25519Instruction);

    let sig_offset = u16::from_le_bytes([data[2], data[3]]) as usize;
    let sig_ix_idx = u16::from_le_bytes([data[4], data[5]]);
    let pk_offset = u16::from_le_bytes([data[6], data[7]]) as usize;
    let pk_ix_idx = u16::from_le_bytes([data[8], data[9]]);
    let msg_offset = u16::from_le_bytes([data[10], data[11]]) as usize;
    let msg_size = u16::from_le_bytes([data[12], data[13]]) as usize;
    let msg_ix_idx = u16::from_le_bytes([data[14], data[15]]);

    require!(
        sig_ix_idx == u16::MAX && pk_ix_idx == u16::MAX && msg_ix_idx == u16::MAX,
        VaultError::InvalidEd25519Instruction
    );
    require!(
        msg_size == CLAIM_MESSAGE_LEN,
        VaultError::InvalidEd25519Instruction
    );
    require!(
        sig_offset + 64 <= data.len()
            && pk_offset + 32 <= data.len()
            && msg_offset + msg_size <= data.len(),
        VaultError::InvalidEd25519Instruction
    );

    require!(
        &data[pk_offset..pk_offset + 32] == expected_signer,
        VaultError::InvalidVoucherSigner
    );
    require!(
        &data[msg_offset..msg_offset + CLAIM_MESSAGE_LEN] == expected_msg,
        VaultError::InvalidVoucherMessage
    );

    Ok(())
}

#[derive(Accounts)]
pub struct InitializeVault<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    pub mint: Account<'info, Mint>,
    #[account(
        init,
        payer = admin,
        space = 8 + VaultConfig::INIT_SPACE,
        seeds = [b"vault_config", mint.key().as_ref()],
        bump
    )]
    pub vault_config: Account<'info, VaultConfig>,
    /// CHECK: PDA authority that owns `vault_token_account`.
    #[account(
        seeds = [b"vault_authority", vault_config.key().as_ref()],
        bump
    )]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(
        init,
        payer = admin,
        associated_token::mint = mint,
        associated_token::authority = vault_authority
    )]
    pub vault_token_account: Account<'info, TokenAccount>,
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
}

#[derive(Accounts)]
pub struct Deposit<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    #[account(
        mut,
        seeds = [b"vault_config", vault_config.mint.as_ref()],
        bump
    )]
    pub vault_config: Account<'info, VaultConfig>,
    /// CHECK: PDA authority that owns `vault_token_account`.
    #[account(
        seeds = [b"vault_authority", vault_config.key().as_ref()],
        bump = vault_config.vault_authority_bump
    )]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(
        mut,
        token::mint = vault_config.mint,
        token::authority = user
    )]
    pub user_token_account: Account<'info, TokenAccount>,
    #[account(
        mut,
        associated_token::mint = vault_config.mint,
        associated_token::authority = vault_authority
    )]
    pub vault_token_account: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
#[instruction(amount: u64, nonce: u64)]
pub struct Claim<'info> {
    #[account(mut)]
    pub recipient: Signer<'info>,
    #[account(
        mut,
        seeds = [b"vault_config", vault_config.mint.as_ref()],
        bump
    )]
    pub vault_config: Account<'info, VaultConfig>,
    /// CHECK: PDA authority that owns `vault_token_account`.
    #[account(
        seeds = [b"vault_authority", vault_config.key().as_ref()],
        bump = vault_config.vault_authority_bump
    )]
    pub vault_authority: UncheckedAccount<'info>,
    #[account(
        mut,
        associated_token::mint = vault_config.mint,
        associated_token::authority = vault_authority
    )]
    pub vault_token_account: Account<'info, TokenAccount>,
    #[account(
        init_if_needed,
        payer = recipient,
        associated_token::mint = mint,
        associated_token::authority = recipient
    )]
    pub recipient_token_account: Account<'info, TokenAccount>,
    #[account(address = vault_config.mint)]
    pub mint: Account<'info, Mint>,
    #[account(
        init,
        payer = recipient,
        space = 8 + ClaimNonce::INIT_SPACE,
        seeds = [b"claim_nonce", vault_config.key().as_ref(), &nonce.to_le_bytes()],
        bump
    )]
    pub claim_nonce: Account<'info, ClaimNonce>,
    /// CHECK: Solana Instructions sysvar verified by address constraint.
    #[account(address = INSTRUCTIONS_SYSVAR_ID)]
    pub instructions_sysvar: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub associated_token_program: Program<'info, AssociatedToken>,
}

#[derive(Accounts)]
pub struct AdminOnly<'info> {
    pub admin: Signer<'info>,
    #[account(
        mut,
        has_one = admin,
        seeds = [b"vault_config", vault_config.mint.as_ref()],
        bump
    )]
    pub vault_config: Account<'info, VaultConfig>,
}

#[derive(Accounts)]
pub struct AcceptAdmin<'info> {
    pub new_admin: Signer<'info>,
    #[account(
        mut,
        seeds = [b"vault_config", vault_config.mint.as_ref()],
        bump
    )]
    pub vault_config: Account<'info, VaultConfig>,
}

#[account]
#[derive(InitSpace)]
pub struct VaultConfig {
    pub admin: Pubkey,
    pub pending_admin: Option<Pubkey>,
    pub signer_pubkey: [u8; 32],
    pub mint: Pubkey,
    pub vault_authority_bump: u8,
    pub paused: bool,
    pub max_claim_per_tx: u64,
    pub hourly_outflow_cap: u64,
    pub daily_outflow_cap: u64,
    pub window_start_unix: i64,
    pub window_outflow: u64,
    pub daily_window_start_unix: i64,
    pub daily_window_outflow: u64,
    pub total_deposited: u64,
    pub total_claimed: u64,
}

/// Replay-protection marker PDA.
/// SECURITY INVARIANT: ClaimNonce accounts MUST NEVER have a close instruction;
/// closing a nonce PDA would allow replay if an old voucher signature remained valid.
#[account]
#[derive(InitSpace)]
pub struct ClaimNonce {
    pub nonce: u64,
    pub recipient: Pubkey,
    pub amount: u64,
    pub claimed_at: i64,
}

#[event]
pub struct DepositEvent {
    pub user: Pubkey,
    pub account_id_hash: [u8; 32],
    pub amount: u64,
    pub timestamp: i64,
}

#[event]
pub struct ClaimEvent {
    pub recipient: Pubkey,
    pub account_id_hash: [u8; 32],
    pub amount: u64,
    pub nonce: u64,
    pub timestamp: i64,
}

#[error_code]
pub enum VaultError {
    #[msg("Vault is currently paused.")]
    VaultPaused,
    #[msg("Amount must be greater than zero.")]
    InvalidAmount,
    #[msg("Invalid vault configuration.")]
    InvalidConfig,
    #[msg("Claim exceeds max_claim_per_tx limit.")]
    ExceedsMaxClaimPerTx,
    #[msg("Hourly vault outflow circuit breaker exceeded.")]
    HourlyOutflowCapExceeded,
    #[msg("24-hour vault outflow circuit breaker exceeded.")]
    DailyOutflowCapExceeded,
    #[msg("Withdrawal voucher has expired.")]
    VoucherExpired,
    #[msg("Missing preceding Ed25519 verification instruction.")]
    MissingEd25519Instruction,
    #[msg("Invalid Ed25519 instruction format.")]
    InvalidEd25519Instruction,
    #[msg("Ed25519 signer does not match configured backend signer.")]
    InvalidVoucherSigner,
    #[msg("Ed25519 signed message does not match claim parameters.")]
    InvalidVoucherMessage,
    #[msg("Arithmetic overflow.")]
    MathOverflow,
    #[msg("Caller is not the proposed pending admin.")]
    UnauthorizedPendingAdmin,
}
