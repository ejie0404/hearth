using Hearthroot.Camera;
using Hearthroot.Core.Events;
using Hearthroot.Core.Logging;
using Hearthroot.Core.Quality;
using Hearthroot.Core.Time;
using Hearthroot.Economy;
using Hearthroot.Farming;
using Hearthroot.Interaction;
using Hearthroot.Inventory;
using Hearthroot.Items;
using Hearthroot.Player;
using Hearthroot.Saving;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.Rendering.Universal;
#if ENABLE_INPUT_SYSTEM
using UnityEngine.InputSystem.UI;
#endif

namespace Hearthroot.Core
{
    /// <summary>
    /// Play-mode entry. Builds the Wickstead Hollow prototype, registers services, and wires save.
    /// Press Play in an empty scene — AfterSceneLoad creates this component if none exists.
    /// No Bootstrap.unity is required. Does not own farming rules or economy math.
    /// </summary>
    [DefaultExecutionOrder(-500)]
    [DisallowMultipleComponent]
    public sealed class GameBootstrap : MonoBehaviour
    {
        public const string DefaultSlot = "slot0";
        public const int StartingCoins = 500;
        public const int InventorySize = 24;

        static GameBootstrap _instance;
        static bool _ensuring;

        GameTimeService _time;
        Hearthroot.Inventory.Inventory _inventory;
        Hotbar _hotbar;
        Wallet _wallet;
        LocalSaveService _saves;
        FarmGrid _farm;
        PlayerController _player;
        ThirdPersonCamera _camera;
        PrototypeHud _hud;
        bool _started;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.AfterSceneLoad)]
        static void EnsureBootstrap()
        {
            if (_ensuring)
            {
                return;
            }

            if (Object.FindObjectOfType<GameBootstrap>() != null)
            {
                return;
            }

            _ensuring = true;
            var go = new GameObject("GameBootstrap");
            go.AddComponent<GameBootstrap>();
            _ensuring = false;
        }

        void Awake()
        {
            if (_instance != null && _instance != this)
            {
                Destroy(gameObject);
                return;
            }

            _instance = this;
            DontDestroyOnLoad(gameObject);
            GameServices.Clear();
            GameEventsClearSafe();
            try
            {
                StartSession();
            }
            catch (System.Exception ex)
            {
                GameLog.Exception(ex, "GameBootstrap failed to start the session.");
            }
        }

        void OnDestroy()
        {
            if (_instance == this)
            {
                _instance = null;
                GameServices.Clear();
                GameEventsClearSafe();
            }
        }

        void Update()
        {
            if (!_started || GameplaySession.Paused)
            {
                return;
            }

            _time?.Tick(UnityEngine.Time.deltaTime);
        }

        void StartSession()
        {
            _time = new GameTimeService();
            _inventory = new Hearthroot.Inventory.Inventory(InventorySize);
            _hotbar = new Hotbar(_inventory);
            _wallet = new Wallet(StartingCoins);
            _saves = new LocalSaveService();
            _farm = new FarmGrid(48, 48);

            GameServices.Register(_time);
            GameServices.Register(_inventory);
            GameServices.Register(_hotbar);
            GameServices.Register(_wallet);
            GameServices.Register<ISaveService>(_saves);
            GameServices.Register(_saves);
            GameServices.Register(_farm);

            TryRegisterItemDatabase();
            GiveStartingKit();

            // Camera first so the Game view is never a black empty scene if world build fails.
            _camera = SpawnCamera(null);
            DisableOtherCameras(_camera != null ? _camera.GetComponent<UnityEngine.Camera>() : null);
            EnsureEventSystem();

            PrototypeWorldBuilder world = null;
            try
            {
                world = PrototypeWorldBuilder.Build(transform);
            }
            catch (System.Exception ex)
            {
                GameLog.Exception(ex, "Prototype world failed to build.");
            }

            _player = SpawnPlayer(world != null && world.PlayerSpawn != null
                ? world.PlayerSpawn
                : transform);
            if (_camera != null)
            {
                _camera.Bind(_player != null ? _player.transform : null, _player != null ? _player.InputReader : null);
            }

            if (_player != null)
            {
                _player.BindCamera(_camera);
            }

            var hudGo = new GameObject("PrototypeHud");
            hudGo.transform.SetParent(transform, false);
            _hud = hudGo.AddComponent<PrototypeHud>();
            _hud.Bind(_player);

#if UNITY_EDITOR || DEVELOPMENT_BUILD
            if (GetComponent<Hearthroot.DebugTools.DevCheats>() == null)
            {
                gameObject.AddComponent<Hearthroot.DebugTools.DevCheats>();
            }
#endif

            GameplaySession.ResetSession();
            _time.NotifyNewGameStarted();
            _started = true;
            GameLog.Info("Wickstead Hollow session started.");
        }

        void TryRegisterItemDatabase()
        {
            ItemDatabase database = null;
            ItemDatabase[] loaded = UnityEngine.Resources.LoadAll<ItemDatabase>(string.Empty);
            if (loaded != null && loaded.Length > 0)
            {
                database = loaded[0];
            }

            if (database == null)
            {
                ItemDatabase[] all = UnityEngine.Resources.FindObjectsOfTypeAll<ItemDatabase>();
                if (all != null && all.Length > 0)
                {
                    database = all[0];
                }
            }

            if (database == null)
            {
                database = RuntimeItemFactory.CreatePrototypeDatabase();
            }

            if (database != null)
            {
                database.Rebuild();
                GameServices.Register(database);
            }
        }

        void GiveStartingKit()
        {
            _inventory.TryAdd(GameIds.ToolHoeBasic, 1, ItemQuality.Common);
            _inventory.TryAdd(GameIds.ToolWateringCanBasic, 1, ItemQuality.Common);
            _inventory.TryAdd(GameIds.ToolAxeBasic, 1, ItemQuality.Common);
            _inventory.TryAdd(GameIds.ToolPickaxeBasic, 1, ItemQuality.Common);
            _inventory.TryAdd(GameIds.SeedCarrot, 10, ItemQuality.Common);
        }

        PlayerController SpawnPlayer(Transform spawn)
        {
            var go = new GameObject("Player");
            go.transform.SetParent(transform, false);
            try
            {
                go.tag = "Player";
            }
            catch (UnityException)
            {
                // Tag list may omit Player in a stripped project.
            }

            go.transform.SetPositionAndRotation(
                spawn.position + Vector3.up * 0.15f,
                spawn.rotation);

            var controller = go.AddComponent<CharacterController>();
            controller.height = 1.8f;
            controller.radius = 0.32f;
            controller.center = new Vector3(0f, 0.9f, 0f);
            controller.slopeLimit = 45f;
            controller.stepOffset = 0.35f;
            controller.minMoveDistance = 0f;
            controller.skinWidth = 0.04f;

            BuildPlayerVisual(go.transform);

            go.AddComponent<PlayerInputReader>();
            go.AddComponent<PlayerMotor>();
            go.AddComponent<PlayerStamina>();
            var animator = go.AddComponent<PlayerAnimatorDriver>();
            go.AddComponent<PlayerHotbarBinder>();
            go.AddComponent<PlayerInteractor>();
            Transform visual = go.transform.Find("Visual");
            Transform tool = go.transform.Find("Visual/ToolPivot");
            if (animator != null)
            {
                animator.Bind(visual, tool);
            }

            return go.AddComponent<PlayerController>();
        }

        static void BuildPlayerVisual(Transform root)
        {
            var visual = new GameObject("Visual");
            visual.transform.SetParent(root, false);

            if (KenneyMeshLibrary.Has(KenneyCatalog.Player))
            {
                GameObject body = KenneyMeshLibrary.Spawn(
                    KenneyCatalog.Player,
                    visual.transform,
                    Vector3.zero,
                    Quaternion.identity,
                    Vector3.one);
                body.name = "Body";
                AttachToolPivot(visual.transform);
                return;
            }

            var bodyPrim = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            bodyPrim.name = "Body";
            bodyPrim.transform.SetParent(visual.transform, false);
            bodyPrim.transform.localPosition = new Vector3(0f, 0.9f, 0f);
            Destroy(bodyPrim.GetComponent<Collider>());
            bodyPrim.GetComponent<Renderer>().sharedMaterial =
                RuntimePrimitiveFactory.CreateMaterial(new Color(0.78f, 0.42f, 0.28f));

            var hat = GameObject.CreatePrimitive(PrimitiveType.Cube);
            hat.name = "Hat";
            hat.transform.SetParent(visual.transform, false);
            hat.transform.localPosition = new Vector3(0f, 1.78f, 0f);
            hat.transform.localScale = new Vector3(0.55f, 0.18f, 0.55f);
            Destroy(hat.GetComponent<Collider>());
            hat.GetComponent<Renderer>().sharedMaterial =
                RuntimePrimitiveFactory.CreateMaterial(new Color(0.35f, 0.22f, 0.12f));

            var brim = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            brim.name = "Brim";
            brim.transform.SetParent(visual.transform, false);
            brim.transform.localPosition = new Vector3(0f, 1.68f, 0f);
            brim.transform.localScale = new Vector3(0.85f, 0.04f, 0.85f);
            Object.Destroy(brim.GetComponent<Collider>());
            brim.GetComponent<Renderer>().sharedMaterial =
                RuntimePrimitiveFactory.CreateMaterial(new Color(0.32f, 0.2f, 0.1f));

            var nose = GameObject.CreatePrimitive(PrimitiveType.Cube);
            nose.name = "Nose";
            nose.transform.SetParent(visual.transform, false);
            nose.transform.localPosition = new Vector3(0f, 1.22f, 0.28f);
            nose.transform.localScale = new Vector3(0.12f, 0.1f, 0.18f);
            Destroy(nose.GetComponent<Collider>());
            nose.GetComponent<Renderer>().sharedMaterial =
                RuntimePrimitiveFactory.CreateMaterial(new Color(0.9f, 0.72f, 0.55f));

            var toolPivot = new GameObject("ToolPivot");
            toolPivot.transform.SetParent(visual.transform, false);
            toolPivot.transform.localPosition = new Vector3(0.38f, 0.95f, 0.15f);

            var tool = GameObject.CreatePrimitive(PrimitiveType.Cube);
            tool.name = "Tool";
            tool.transform.SetParent(toolPivot.transform, false);
            tool.transform.localPosition = new Vector3(0f, -0.15f, 0.35f);
            tool.transform.localRotation = Quaternion.Euler(55f, 0f, 0f);
            tool.transform.localScale = new Vector3(0.08f, 0.08f, 0.85f);
            Destroy(tool.GetComponent<Collider>());
            tool.GetComponent<Renderer>().sharedMaterial =
                RuntimePrimitiveFactory.CreateMaterial(new Color(0.55f, 0.55f, 0.58f));
        }

        static void AttachToolPivot(Transform visual)
        {
            var toolPivot = new GameObject("ToolPivot");
            toolPivot.transform.SetParent(visual, false);
            toolPivot.transform.localPosition = new Vector3(0.38f, 0.95f, 0.15f);

            var tool = GameObject.CreatePrimitive(PrimitiveType.Cube);
            tool.name = "Tool";
            tool.transform.SetParent(toolPivot.transform, false);
            tool.transform.localPosition = new Vector3(0f, -0.15f, 0.35f);
            tool.transform.localRotation = Quaternion.Euler(55f, 0f, 0f);
            tool.transform.localScale = new Vector3(0.08f, 0.08f, 0.85f);
            Object.Destroy(tool.GetComponent<Collider>());
            tool.GetComponent<Renderer>().sharedMaterial =
                RuntimePrimitiveFactory.CreateMaterial(new Color(0.55f, 0.55f, 0.58f));
        }

        static void DisableOtherCameras(UnityEngine.Camera keep)
        {
            UnityEngine.Camera[] cameras = Object.FindObjectsOfType<UnityEngine.Camera>();
            for (int i = 0; i < cameras.Length; i++)
            {
                if (cameras[i] == null || cameras[i] == keep)
                {
                    continue;
                }

                cameras[i].enabled = false;
                var listener = cameras[i].GetComponent<AudioListener>();
                if (listener != null)
                {
                    listener.enabled = false;
                }
            }
        }

        ThirdPersonCamera SpawnCamera(PlayerController player)
        {
            var camGo = new GameObject("PlayerCamera");
            camGo.transform.SetParent(transform, false);
            try
            {
                camGo.tag = "MainCamera";
            }
            catch (UnityException)
            {
            }

            var cam = camGo.AddComponent<UnityEngine.Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.48f, 0.66f, 0.8f);
            cam.fieldOfView = 48f;
            cam.nearClipPlane = 0.12f;
            cam.farClipPlane = 180f;
            cam.enabled = true;
            if (camGo.GetComponent<AudioListener>() == null)
            {
                camGo.AddComponent<AudioListener>();
            }

            try
            {
                var urp = camGo.GetComponent<UniversalAdditionalCameraData>();
                if (urp == null)
                {
                    urp = camGo.AddComponent<UniversalAdditionalCameraData>();
                }

                urp.renderType = CameraRenderType.Base;
                urp.renderPostProcessing = false;
            }
            catch (System.Exception ex)
            {
                GameLog.Warning("URP camera data skipped: " + ex.Message);
            }

            var rig = camGo.AddComponent<ThirdPersonCamera>();
            if (player != null)
            {
                rig.Bind(player.transform, player.InputReader);
            }
            else
            {
                camGo.transform.SetPositionAndRotation(
                    new Vector3(2.6f, 7.5f, -22f),
                    Quaternion.Euler(28f, 0f, 0f));
            }

            return rig;
        }

        static void EnsureEventSystem()
        {
            if (FindObjectOfType<EventSystem>() != null)
            {
                return;
            }

            var go = new GameObject("EventSystem");
            if (_instance != null)
            {
                go.transform.SetParent(_instance.transform, false);
            }

            go.AddComponent<EventSystem>();
#if ENABLE_INPUT_SYSTEM
            go.AddComponent<InputSystemUIInputModule>();
#else
            go.AddComponent<StandaloneInputModule>();
#endif
        }

        public static bool SaveSlot(string slotId)
        {
            if (_instance == null)
            {
                GameLog.Error("Save requested before bootstrap.");
                return false;
            }

            return _instance.SaveInternal(string.IsNullOrEmpty(slotId) ? DefaultSlot : slotId);
        }

        public static bool LoadSlot(string slotId)
        {
            if (_instance == null)
            {
                GameLog.Error("Load requested before bootstrap.");
                return false;
            }

            return _instance.LoadInternal(string.IsNullOrEmpty(slotId) ? DefaultSlot : slotId);
        }

        bool SaveInternal(string slotId)
        {
            if (_player != null && _player.Hotbar != null)
            {
                _hotbar.Select(_player.Hotbar.SelectedIndex);
            }

            var data = new GameSaveData();
            CapturePlayer(data);
            _inventory.Capture(data);
            _hotbar.Capture(data);
            _wallet.Capture(data);
            _time.Capture(data);
            _farm.Capture(data);

            bool ok = _saves.TrySave(slotId, data);
            PrototypeHud.Toast(ok ? "Farm saved." : "Save failed.");
            return ok;
        }

        bool LoadInternal(string slotId)
        {
            if (!_saves.TryLoad(slotId, out GameSaveData data) || data == null)
            {
                PrototypeHud.Toast("No save in that slot.");
                return false;
            }

            _inventory.Restore(data);
            _hotbar.Restore(data);
            _wallet.Restore(data);
            _time.Restore(data);
            _farm.Restore(data);
            RestorePlayer(data);
            PrototypeHud.Toast("Farm loaded.");
            return true;
        }

        void CapturePlayer(GameSaveData data)
        {
            if (_player == null)
            {
                return;
            }

            Vector3 p = _player.transform.position;
            data.Player.PositionX = p.x;
            data.Player.PositionY = p.y;
            data.Player.PositionZ = p.z;
            data.Player.Yaw = _player.transform.eulerAngles.y;
            if (_player.Stamina != null)
            {
                data.Player.Stamina = _player.Stamina.Current;
                data.Player.MaxStamina = _player.Stamina.Max;
            }
        }

        void RestorePlayer(GameSaveData data)
        {
            if (_player == null || data.Player == null)
            {
                return;
            }

            var pos = new Vector3(data.Player.PositionX, data.Player.PositionY, data.Player.PositionZ);
            var rot = Quaternion.Euler(0f, data.Player.Yaw, 0f);
            if (_player.Motor != null)
            {
                _player.Motor.Warp(pos, rot);
            }
            else
            {
                _player.transform.SetPositionAndRotation(pos, rot);
            }

            if (_player.Stamina != null)
            {
                _player.Stamina.SetCurrent(data.Player.Stamina);
            }

            if (_player.Hotbar != null)
            {
                _player.Hotbar.Select(data.Inventory != null ? data.Inventory.SelectedHotbarIndex : 0);
            }

            if (_camera != null)
            {
                _camera.SnapToTarget();
            }
        }

        static void GameEventsClearSafe()
        {
            GameEvents.ClearSubscribers();
        }
    }
}
