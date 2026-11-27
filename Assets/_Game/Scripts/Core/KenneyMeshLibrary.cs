using UnityEngine;

namespace Hearthroot.Core
{
    /// <summary>
    /// Instantiates curated Kenney CC0 meshes from Resources. Falls back to primitives.
    /// </summary>
    public static class KenneyMeshLibrary
    {
        public static GameObject Spawn(string resourcePath, Transform parent, Vector3 position, Quaternion rotation, Vector3 scale)
        {
            return Spawn(resourcePath, parent, position, rotation, scale, walkable: false);
        }

        public static GameObject SpawnWalkable(string resourcePath, Transform parent, Vector3 position)
        {
            return Spawn(resourcePath, parent, position, Quaternion.identity, Vector3.one, walkable: true);
        }

        public static GameObject Spawn(string resourcePath, Transform parent, Vector3 position, Quaternion rotation, Vector3 scale, bool walkable)
        {
            GameObject instance = TryInstantiate(resourcePath, parent);
            if (instance == null)
            {
                instance = FallbackCube(resourcePath, parent);
            }

            instance.transform.SetPositionAndRotation(position, rotation);
            Vector3 applied = scale;
            if (applied == Vector3.one)
            {
                float recommended = KenneyCatalog.RecommendedScale(resourcePath);
                applied = Vector3.one * recommended;
            }

            if (applied != Vector3.zero)
            {
                instance.transform.localScale = applied;
            }

            StripImportedColliders(instance);
            if (walkable)
            {
                AddMeshColliders(instance);
            }

            return instance;
        }

        public static GameObject Spawn(string resourcePath, Transform parent, Vector3 position)
        {
            return Spawn(resourcePath, parent, position, Quaternion.identity, Vector3.one);
        }

        public static bool Has(string resourcePath)
        {
            return !string.IsNullOrEmpty(resourcePath) && UnityEngine.Resources.Load<GameObject>(resourcePath) != null;
        }

        static GameObject TryInstantiate(string resourcePath, Transform parent)
        {
            if (string.IsNullOrEmpty(resourcePath))
            {
                return null;
            }

            GameObject prefab = UnityEngine.Resources.Load<GameObject>(resourcePath);
            if (prefab == null)
            {
                return null;
            }

            GameObject go = Object.Instantiate(prefab, parent);
            go.name = prefab.name;
            return go;
        }

        static GameObject FallbackCube(string resourcePath, Transform parent)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = "Fallback_" + (resourcePath ?? "mesh");
            go.transform.SetParent(parent, false);
            var renderer = go.GetComponent<Renderer>();
            if (renderer != null)
            {
                renderer.sharedMaterial = RuntimePrimitiveFactory.CreateMaterial(new Color(0.45f, 0.55f, 0.32f));
            }

            Object.Destroy(go.GetComponent<Collider>());
            return go;
        }

        static void StripImportedColliders(GameObject root)
        {
            Collider[] colliders = root.GetComponentsInChildren<Collider>(true);
            for (int i = 0; i < colliders.Length; i++)
            {
                Object.Destroy(colliders[i]);
            }
        }

        static void AddMeshColliders(GameObject root)
        {
            MeshFilter[] filters = root.GetComponentsInChildren<MeshFilter>(true);
            for (int i = 0; i < filters.Length; i++)
            {
                if (filters[i] == null || filters[i].sharedMesh == null)
                {
                    continue;
                }

                MeshCollider col = filters[i].gameObject.GetComponent<MeshCollider>();
                if (col == null)
                {
                    col = filters[i].gameObject.AddComponent<MeshCollider>();
                }

                col.sharedMesh = filters[i].sharedMesh;
                col.convex = false;
            }
        }
    }
}
