using Hearthroot.Core;
using Hearthroot.Interaction;
using UnityEngine;
using UnityEngine.UI;

namespace Hearthroot.Player
{
    /// <summary>
    /// Runtime uGUI HUD. Uses UnityEngine.UI.Text so TMP assets are not required.
    /// Inventory grid is display-only.
    /// </summary>
    [DefaultExecutionOrder(100)]
    public sealed class PrototypeHud : MonoBehaviour
    {
        static PrototypeHud _instance;

        PlayerStamina _stamina;
        PlayerHotbarBinder _hotbar;
        PlayerInteractor _interactor;
        Image _staminaFill;
        Text _timeLabel;
        Text _coinsLabel;
        Text _promptLabel;
        Text _helpLabel;
        Text _toastLabel;
        Text _pauseLabel;
        GameObject _inventoryRoot;
        Image[] _hotbarSlots;
        Text[] _hotbarLabels;
        Image[] _invSlots;
        Text[] _invLabels;
        float _toastUntil;
        Font _font;
        Sprite _sprite;

        public static void Toast(string message)
        {
            if (_instance == null)
            {
                Debug.Log("[Hearthroot] " + message);
                return;
            }

            _instance._toastLabel.text = message;
            _instance._toastUntil = Time.unscaledTime + 2.6f;
        }

        public static void ShowInventory(bool visible)
        {
            if (_instance == null || _instance._inventoryRoot == null)
            {
                return;
            }

            _instance._inventoryRoot.SetActive(visible);
        }

        public void Bind(PlayerController player)
        {
            if (player == null)
            {
                return;
            }

            _stamina = player.Stamina;
            _hotbar = player.Hotbar;
            _interactor = player.Interactor;
        }

        void Awake()
        {
            _instance = this;
            _font = ResolveFont();
            _sprite = CreateSprite();
            Build();
        }

        void OnDestroy()
        {
            if (_instance == this)
            {
                _instance = null;
            }
        }

        void Update()
        {
            if (_stamina != null && _staminaFill != null)
            {
                _staminaFill.fillAmount = _stamina.Normalized;
            }

            TimeReadout time = ExternalServiceHub.ReadTime();
            _timeLabel.text = time.ToDisplay();
            _coinsLabel.text = ExternalServiceHub.GetCoins() + " coins";

            string prompt = _interactor != null ? _interactor.CurrentPrompt : string.Empty;
            _promptLabel.text = string.IsNullOrEmpty(prompt) ? string.Empty : "[E]  " + prompt;
            _pauseLabel.enabled = GameplaySession.Paused;

            if (_toastUntil > 0f && Time.unscaledTime > _toastUntil)
            {
                _toastLabel.text = string.Empty;
                _toastUntil = 0f;
            }

            RefreshSlots();
        }

        void RefreshSlots()
        {
            ItemStackView[] slots;
            if (!ExternalServiceHub.TryReadSlots(out slots) || slots == null)
            {
                slots = System.Array.Empty<ItemStackView>();
            }

            int selected = _hotbar != null ? _hotbar.SelectedIndex : 0;
            for (int i = 0; i < _hotbarSlots.Length; i++)
            {
                string text = (i + 1).ToString();
                if (i < slots.Length && slots[i].Count > 0 && !string.IsNullOrEmpty(slots[i].Id))
                {
                    text = ShortName(slots[i].Id) + "\n" + slots[i].Count;
                }

                _hotbarLabels[i].text = text;
                _hotbarSlots[i].color = i == selected
                    ? new Color(0.95f, 0.82f, 0.32f, 0.92f)
                    : new Color(0.18f, 0.14f, 0.1f, 0.78f);
            }

            if (_inventoryRoot == null || !_inventoryRoot.activeSelf)
            {
                return;
            }

            for (int i = 0; i < _invSlots.Length; i++)
            {
                string text = string.Empty;
                if (i < slots.Length && slots[i].Count > 0 && !string.IsNullOrEmpty(slots[i].Id))
                {
                    text = ShortName(slots[i].Id) + "\nx" + slots[i].Count;
                }

                _invLabels[i].text = text;
                bool selectedInv = i == selected && i < 9;
                _invSlots[i].color = selectedInv
                    ? new Color(0.42f, 0.34f, 0.16f, 0.95f)
                    : new Color(0.16f, 0.13f, 0.09f, 0.9f);
            }
        }

        void Build()
        {
            var canvasGo = new GameObject("HudCanvas");
            canvasGo.transform.SetParent(transform, false);
            var canvas = canvasGo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.ScreenSpaceOverlay;
            canvas.sortingOrder = 50;
            var scaler = canvasGo.AddComponent<CanvasScaler>();
            scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
            scaler.referenceResolution = new Vector2(1920f, 1080f);
            scaler.matchWidthOrHeight = 0.5f;
            canvasGo.AddComponent<GraphicRaycaster>();

            CreateLabel(canvasGo.transform, "Time", new Vector2(24f, -20f), new Vector2(0f, 1f),
                new Vector2(480f, 48f), 26, TextAnchor.UpperLeft, out _timeLabel);
            CreateLabel(canvasGo.transform, "Coins", new Vector2(-24f, -20f), new Vector2(1f, 1f),
                new Vector2(360f, 48f), 26, TextAnchor.UpperRight, out _coinsLabel);

            var staminaBg = CreateImage(canvasGo.transform, "StaminaBg", new Vector2(24f, 78f), new Vector2(0f, 0f),
                new Vector2(280f, 22f), new Color(0.1f, 0.08f, 0.05f, 0.75f));
            _staminaFill = CreateImage(staminaBg.transform, "StaminaFill", Vector2.zero, new Vector2(0.5f, 0.5f),
                new Vector2(276f, 18f), new Color(0.38f, 0.78f, 0.36f, 1f));
            _staminaFill.type = Image.Type.Filled;
            _staminaFill.fillMethod = Image.FillMethod.Horizontal;
            _staminaFill.fillAmount = 1f;
            CreateLabel(canvasGo.transform, "StaminaCaption", new Vector2(24f, 100f), new Vector2(0f, 0f),
                new Vector2(280f, 22f), 16, TextAnchor.LowerLeft, out Text staminaCap);
            staminaCap.text = "Stamina";

            CreateLabel(canvasGo.transform, "Prompt", new Vector2(0f, 132f), new Vector2(0.5f, 0f),
                new Vector2(720f, 36f), 24, TextAnchor.MiddleCenter, out _promptLabel);
            CreateLabel(canvasGo.transform, "Toast", new Vector2(0f, 220f), new Vector2(0.5f, 0f),
                new Vector2(860f, 64f), 22, TextAnchor.MiddleCenter, out _toastLabel);
            CreateLabel(canvasGo.transform, "Help", new Vector2(24f, 24f), new Vector2(0f, 0f),
                new Vector2(760f, 48f), 15, TextAnchor.LowerLeft, out _helpLabel);
            _helpLabel.text = "WASD move  •  Mouse look  •  Shift sprint  •  E interact  •  LMB tool  •  1-9 hotbar  •  Tab bag  •  Esc pause  •  F5 save  •  F9 load";

            CreateLabel(canvasGo.transform, "Pause", Vector2.zero, new Vector2(0.5f, 0.5f),
                new Vector2(420f, 80f), 42, TextAnchor.MiddleCenter, out _pauseLabel);
            _pauseLabel.text = "Paused";
            _pauseLabel.enabled = false;

            CreateLabel(canvasGo.transform, "Crosshair", new Vector2(0f, 8f), new Vector2(0.5f, 0.5f),
                new Vector2(32f, 32f), 28, TextAnchor.MiddleCenter, out Text crosshair);
            crosshair.text = "+";

            BuildHotbar(canvasGo.transform);
            BuildInventory(canvasGo.transform);
        }

        void BuildHotbar(Transform parent)
        {
            _hotbarSlots = new Image[9];
            _hotbarLabels = new Text[9];
            var root = new GameObject("Hotbar", typeof(RectTransform));
            root.transform.SetParent(parent, false);
            var rt = root.GetComponent<RectTransform>();
            rt.anchorMin = new Vector2(0.5f, 0f);
            rt.anchorMax = new Vector2(0.5f, 0f);
            rt.pivot = new Vector2(0.5f, 0f);
            rt.anchoredPosition = new Vector2(0f, 28f);
            rt.sizeDelta = new Vector2(820f, 78f);

            const float size = 72f;
            const float gap = 8f;
            float total = 9f * size + 8f * gap;
            float start = -total * 0.5f + size * 0.5f;
            for (int i = 0; i < 9; i++)
            {
                var slot = CreateImage(root.transform, "Slot" + (i + 1),
                    new Vector2(start + i * (size + gap), 4f), new Vector2(0.5f, 0f),
                    new Vector2(size, size), new Color(0.18f, 0.14f, 0.1f, 0.78f));
                _hotbarSlots[i] = slot;
                CreateLabel(slot.transform, "Label", Vector2.zero, new Vector2(0.5f, 0.5f),
                    new Vector2(size - 6f, size - 6f), 13, TextAnchor.MiddleCenter, out _hotbarLabels[i]);
                _hotbarLabels[i].text = (i + 1).ToString();
            }
        }

        void BuildInventory(Transform parent)
        {
            _inventoryRoot = new GameObject("InventoryPanel", typeof(RectTransform));
            _inventoryRoot.transform.SetParent(parent, false);
            var rt = _inventoryRoot.GetComponent<RectTransform>();
            rt.anchorMin = new Vector2(0.5f, 0.5f);
            rt.anchorMax = new Vector2(0.5f, 0.5f);
            rt.pivot = new Vector2(0.5f, 0.5f);
            rt.sizeDelta = new Vector2(560f, 460f);
            var bg = _inventoryRoot.AddComponent<Image>();
            bg.sprite = _sprite;
            bg.color = new Color(0.09f, 0.07f, 0.05f, 0.92f);

            CreateLabel(_inventoryRoot.transform, "Title", new Vector2(0f, -16f), new Vector2(0.5f, 1f),
                new Vector2(500f, 36f), 24, TextAnchor.MiddleCenter, out Text title);
            title.text = "Satchel";

            const int cols = 6;
            const int rows = 4;
            _invSlots = new Image[cols * rows];
            _invLabels = new Text[cols * rows];
            const float size = 72f;
            const float gap = 8f;
            float gridW = cols * size + (cols - 1) * gap;
            float gridH = rows * size + (rows - 1) * gap;
            Vector2 origin = new Vector2(-gridW * 0.5f + size * 0.5f, gridH * 0.5f - size * 0.5f - 18f);
            for (int i = 0; i < _invSlots.Length; i++)
            {
                int x = i % cols;
                int y = i / cols;
                var slot = CreateImage(_inventoryRoot.transform, "Inv" + i,
                    origin + new Vector2(x * (size + gap), -y * (size + gap)),
                    new Vector2(0.5f, 0.5f), new Vector2(size, size),
                    new Color(0.16f, 0.13f, 0.09f, 0.9f));
                _invSlots[i] = slot;
                CreateLabel(slot.transform, "Label", Vector2.zero, new Vector2(0.5f, 0.5f),
                    new Vector2(size - 6f, size - 6f), 12, TextAnchor.MiddleCenter, out _invLabels[i]);
            }

            _inventoryRoot.SetActive(false);
        }

        Image CreateImage(Transform parent, string name, Vector2 anchored, Vector2 anchor, Vector2 size, Color color)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = anchor;
            rt.anchorMax = anchor;
            rt.pivot = anchor;
            rt.anchoredPosition = anchored;
            rt.sizeDelta = size;
            var img = go.AddComponent<Image>();
            img.sprite = _sprite;
            img.color = color;
            return img;
        }

        void CreateLabel(Transform parent, string name, Vector2 anchored, Vector2 anchor, Vector2 size,
            int fontSize, TextAnchor align, out Text text)
        {
            var go = new GameObject(name, typeof(RectTransform));
            go.transform.SetParent(parent, false);
            var rt = go.GetComponent<RectTransform>();
            rt.anchorMin = anchor;
            rt.anchorMax = anchor;
            rt.pivot = anchor;
            rt.anchoredPosition = anchored;
            rt.sizeDelta = size;
            text = go.AddComponent<Text>();
            text.font = _font;
            text.fontSize = fontSize;
            text.alignment = align;
            text.color = new Color(0.96f, 0.93f, 0.84f, 1f);
            text.horizontalOverflow = HorizontalWrapMode.Wrap;
            text.verticalOverflow = VerticalWrapMode.Overflow;
            text.raycastTarget = false;
        }

        static string ShortName(string id)
        {
            string display = ExternalServiceHub.GetItemDisplayName(id);
            if (!string.IsNullOrEmpty(display) && display != id)
            {
                return display;
            }

            int dot = id.LastIndexOf('.');
            return dot >= 0 && dot < id.Length - 1 ? id.Substring(dot + 1) : id;
        }

        static Font ResolveFont()
        {
            Font font = UnityEngine.Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            if (font == null)
            {
                font = UnityEngine.Resources.GetBuiltinResource<Font>("Arial.ttf");
            }

            return font;
        }

        static Sprite CreateSprite()
        {
            Texture2D tex = Texture2D.whiteTexture;
            return Sprite.Create(tex, new Rect(0f, 0f, tex.width, tex.height), new Vector2(0.5f, 0.5f), 4f);
        }
    }
}
