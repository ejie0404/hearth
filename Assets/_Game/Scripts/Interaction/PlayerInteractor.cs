using Hearthroot.Core;
using Hearthroot.Player;
using UnityEngine;

namespace Hearthroot.Interaction
{
    /// <summary>
    /// Facing ray/sphere query plus a downward 1x1 farm-tile highlight.
    /// </summary>
    [DefaultExecutionOrder(20)]
    [DisallowMultipleComponent]
    public sealed class PlayerInteractor : MonoBehaviour
    {
        [SerializeField] float interactDistance = 2.7f;
        [SerializeField] float sphereRadius = 0.38f;
        [SerializeField] float originHeight = 1.15f;
        [SerializeField] float tileAimDistance = 1.8f;

        IInteractable _current;
        Transform _currentTransform;
        Transform _tileHighlight;
        Transform _focusHighlight;
        Renderer _tileRenderer;
        Renderer _focusRenderer;
        Vector3 _focusBaseScale = Vector3.one;

        public IInteractable Current => _current;
        public string CurrentPrompt => _current != null ? _current.Prompt : string.Empty;
        public Vector2Int AimedTile { get; private set; }
        public Vector3 TileWorldCenter { get; private set; }
        public bool HasTile { get; private set; }

        public PlayerStamina Stamina { get; private set; }
        public PlayerHotbarBinder Hotbar { get; private set; }
        public Transform Actor => transform;

        void Awake()
        {
            Stamina = GetComponent<PlayerStamina>();
            Hotbar = GetComponent<PlayerHotbarBinder>();
            BuildHighlights();
        }

        void LateUpdate()
        {
            if (GameplaySession.BlocksGameplay)
            {
                ClearFocus();
                SetHighlightVisible(_tileHighlight, false);
                return;
            }

            UpdateFocus();
            UpdateTile();
            PulseFocus();
        }

        public bool TryInteract()
        {
            if (_current == null || !_current.CanInteract(this))
            {
                return false;
            }

            _current.Interact(this);
            return true;
        }

        public IToolUsable FindToolUsable()
        {
            if (_currentTransform != null)
            {
                IToolUsable onFocus = _currentTransform.GetComponentInParent<IToolUsable>();
                if (onFocus != null)
                {
                    return onFocus;
                }
            }

            Vector3 probe = TileWorldCenter + Vector3.up * 0.6f;
            Collider[] hits = Physics.OverlapSphere(probe, 0.55f, ~0, QueryTriggerInteraction.Collide);
            for (int i = 0; i < hits.Length; i++)
            {
                IToolUsable usable = hits[i].GetComponentInParent<IToolUsable>();
                if (usable != null)
                {
                    return usable;
                }
            }

            return null;
        }

        void UpdateFocus()
        {
            Vector3 origin = transform.position + Vector3.up * originHeight;
            Vector3 direction = transform.forward;
            IInteractable found = null;
            Transform foundTransform = null;
            float best = interactDistance + 0.5f;

            RaycastHit[] hits = Physics.SphereCastAll(
                origin,
                sphereRadius,
                direction,
                interactDistance,
                ~0,
                QueryTriggerInteraction.Collide);

            for (int i = 0; i < hits.Length; i++)
            {
                RaycastHit hit = hits[i];
                if (hit.collider == null || hit.collider.transform.IsChildOf(transform) || hit.collider.transform == transform)
                {
                    continue;
                }

                IInteractable interactable = hit.collider.GetComponentInParent<IInteractable>();
                if (interactable == null || !interactable.CanInteract(this))
                {
                    continue;
                }

                if (hit.distance < best)
                {
                    best = hit.distance;
                    found = interactable;
                    foundTransform = (interactable as Component)?.transform ?? hit.collider.transform;
                }
            }

            if (found == null)
            {
                Collider[] overlap = Physics.OverlapSphere(origin + direction * 0.7f, sphereRadius * 1.4f, ~0, QueryTriggerInteraction.Collide);
                for (int i = 0; i < overlap.Length; i++)
                {
                    if (overlap[i].transform.IsChildOf(transform))
                    {
                        continue;
                    }

                    IInteractable interactable = overlap[i].GetComponentInParent<IInteractable>();
                    if (interactable != null && interactable.CanInteract(this))
                    {
                        found = interactable;
                        foundTransform = (interactable as Component)?.transform ?? overlap[i].transform;
                        break;
                    }
                }
            }

            if (!ReferenceEquals(found, _current))
            {
                _current = found;
                _currentTransform = foundTransform;
            }
            else
            {
                _currentTransform = foundTransform;
            }

            bool show = _currentTransform != null;
            SetHighlightVisible(_focusHighlight, show);
            if (show)
            {
                Bounds bounds = GetWorldBounds(_currentTransform);
                _focusHighlight.position = bounds.center;
                _focusHighlight.rotation = Quaternion.identity;
                _focusBaseScale = bounds.size + Vector3.one * 0.1f;
                _focusHighlight.localScale = _focusBaseScale;
            }
        }

        void UpdateTile()
        {
            Vector3 origin = transform.position + Vector3.up * originHeight + transform.forward * tileAimDistance;
            HasTile = false;
            if (Physics.Raycast(origin, Vector3.down, out RaycastHit hit, 6f, ~0, QueryTriggerInteraction.Ignore))
            {
                int tx = Mathf.FloorToInt(hit.point.x);
                int tz = Mathf.FloorToInt(hit.point.z);
                AimedTile = new Vector2Int(tx, tz);
                TileWorldCenter = new Vector3(tx + 0.5f, hit.point.y + 0.025f, tz + 0.5f);
                HasTile = true;
            }

            SetHighlightVisible(_tileHighlight, HasTile);
            if (HasTile)
            {
                _tileHighlight.position = TileWorldCenter;
                _tileHighlight.rotation = Quaternion.Euler(90f, 0f, 0f);
            }
        }

        void PulseFocus()
        {
            if (_focusHighlight == null || !_focusHighlight.gameObject.activeSelf)
            {
                return;
            }

            float pulse = 1f + Mathf.Sin(Time.unscaledTime * 6f) * 0.06f;
            _focusHighlight.localScale = _focusBaseScale * pulse;
            if (_focusRenderer != null)
            {
                Color c = new Color(1f, 0.86f, 0.2f, 0.55f + 0.25f * Mathf.Abs(Mathf.Sin(Time.unscaledTime * 5f)));
                ApplyColor(_focusRenderer, c);
            }
        }

        void ClearFocus()
        {
            _current = null;
            _currentTransform = null;
            SetHighlightVisible(_focusHighlight, false);
        }

        void BuildHighlights()
        {
            _tileHighlight = GameObject.CreatePrimitive(PrimitiveType.Quad).transform;
            _tileHighlight.name = "TileHighlight";
            _tileHighlight.SetParent(null, true);
            _tileHighlight.rotation = Quaternion.Euler(90f, 0f, 0f);
            _tileHighlight.localScale = new Vector3(0.96f, 0.96f, 1f);
            Object.Destroy(_tileHighlight.GetComponent<Collider>());
            _tileRenderer = _tileHighlight.GetComponent<Renderer>();
            _tileRenderer.sharedMaterial = RuntimePrimitiveFactory.CreateMaterial(
                new Color(1f, 0.92f, 0.25f, 0.75f),
                emissive: true);
            _tileRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            _tileHighlight.gameObject.SetActive(false);

            _focusHighlight = GameObject.CreatePrimitive(PrimitiveType.Cube).transform;
            _focusHighlight.name = "FocusHighlight";
            _focusHighlight.SetParent(null, true);
            Object.Destroy(_focusHighlight.GetComponent<Collider>());
            _focusRenderer = _focusHighlight.GetComponent<Renderer>();
            _focusRenderer.sharedMaterial = RuntimePrimitiveFactory.CreateMaterial(
                new Color(1f, 0.85f, 0.15f, 0.35f),
                emissive: true);
            _focusRenderer.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            _focusHighlight.gameObject.SetActive(false);
        }

        void OnDestroy()
        {
            if (_focusHighlight != null)
            {
                Destroy(_focusHighlight.gameObject);
            }

            if (_tileHighlight != null)
            {
                Destroy(_tileHighlight.gameObject);
            }
        }

        static void SetHighlightVisible(Transform t, bool visible)
        {
            if (t != null && t.gameObject.activeSelf != visible)
            {
                t.gameObject.SetActive(visible);
            }
        }

        static Bounds GetWorldBounds(Transform t)
        {
            Renderer[] renderers = t.GetComponentsInChildren<Renderer>();
            if (renderers.Length == 0)
            {
                return new Bounds(t.position + Vector3.up * 0.5f, Vector3.one);
            }

            Bounds b = renderers[0].bounds;
            for (int i = 1; i < renderers.Length; i++)
            {
                b.Encapsulate(renderers[i].bounds);
            }

            return b;
        }

        static void ApplyColor(Renderer renderer, Color color)
        {
            if (renderer == null)
            {
                return;
            }

            Material mat = renderer.material;
            RuntimePrimitiveFactory.Tint(mat, color);
        }
    }
}
