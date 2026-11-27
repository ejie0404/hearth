using Hearthroot.Interaction;
using UnityEngine;

namespace Hearthroot.Core
{
    /// <summary>
    /// Builds Wickstead Hollow from curated Kenney CC0 meshes, with primitive fallbacks.
    /// </summary>
    public sealed class PrototypeWorldBuilder : MonoBehaviour
    {
        public Transform PlayerSpawn { get; private set; }
        public Transform WorldRoot { get; private set; }

        public static PrototypeWorldBuilder Build(Transform parent)
        {
            var existing = GameObject.Find("HearthrootWorld");
            if (existing != null)
            {
                var found = existing.GetComponent<PrototypeWorldBuilder>();
                if (found != null)
                {
                    return found;
                }
            }

            var go = new GameObject("HearthrootWorld");
            if (parent != null)
            {
                go.transform.SetParent(parent, false);
            }

            var builder = go.AddComponent<PrototypeWorldBuilder>();
            builder.BuildWorld();
            return builder;
        }

        public void BuildWorld()
        {
            WorldRoot = transform;
            HideScenePreviewGround();
            CreateWalkableFloor();
            ApplyLighting();
            CreateGround();
            CreatePath();
            CreateFarmPlots();
            CreateFarmhouse();
            CreatePond();
            CreateShippingBox();
            ScatterTrees();
            ScatterRocks();
            ScatterFoliage();
            PlaceFences();
            PlaceInteractables();
            PlaceNpc();

            var spawnGo = new GameObject("PlayerSpawn");
            spawnGo.transform.SetParent(transform, false);
            spawnGo.transform.position = new Vector3(2.6f, 1.2f, -13.4f);
            spawnGo.transform.rotation = Quaternion.Euler(0f, 0f, 0f);
            PlayerSpawn = spawnGo.transform;
        }

        void CreateWalkableFloor()
        {
            var floor = GameObject.CreatePrimitive(PrimitiveType.Cube);
            floor.name = "WalkableFloor";
            floor.transform.SetParent(transform, false);
            floor.transform.SetPositionAndRotation(new Vector3(0f, -0.5f, 0f), Quaternion.identity);
            floor.transform.localScale = new Vector3(80f, 1f, 80f);
            var renderer = floor.GetComponent<Renderer>();
            if (renderer != null)
            {
                renderer.enabled = false;
            }
        }

        static void HideScenePreviewGround()
        {
            GameObject preview = GameObject.Find("PreviewGround");
            if (preview != null)
            {
                var renderer = preview.GetComponent<Renderer>();
                if (renderer != null)
                {
                    renderer.enabled = false;
                }
            }
        }

        void ApplyLighting()
        {
            Light[] lights = Object.FindObjectsOfType<Light>();
            for (int i = 0; i < lights.Length; i++)
            {
                if (lights[i] != null && lights[i].type == LightType.Directional && !lights[i].transform.IsChildOf(transform))
                {
                    lights[i].enabled = false;
                }
            }

            var lightGo = new GameObject("Sun");
            lightGo.transform.SetParent(transform, false);
            Light sun = lightGo.AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.color = new Color(1f, 0.91f, 0.72f);
            sun.intensity = 1.15f;
            sun.shadows = LightShadows.Soft;
            sun.transform.rotation = Quaternion.Euler(42f, -38f, 0f);

            RenderSettings.sun = sun;
            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(0.46f, 0.5f, 0.4f);
            RenderSettings.fog = true;
            RenderSettings.fogMode = FogMode.Linear;
            RenderSettings.fogColor = new Color(0.62f, 0.73f, 0.68f);
            RenderSettings.fogStartDistance = 28f;
            RenderSettings.fogEndDistance = 82f;
        }

        void CreateGround()
        {
            if (KenneyMeshLibrary.Has(KenneyCatalog.GroundGrass))
            {
                for (int x = -12; x <= 12; x++)
                {
                    for (int z = -12; z <= 12; z++)
                    {
                        KenneyMeshLibrary.SpawnWalkable(
                            KenneyCatalog.GroundGrass,
                            transform,
                            new Vector3(x, 0f, z));
                    }
                }

                return;
            }

            var ground = GameObject.CreatePrimitive(PrimitiveType.Plane);
            ground.name = "Ground";
            ground.transform.SetParent(transform, false);
            ground.transform.localScale = new Vector3(4.8f, 1f, 4.8f);
            ground.GetComponent<Renderer>().sharedMaterial = RuntimePrimitiveFactory.CreateMaterial(
                new Color(0.38f, 0.58f, 0.3f));
        }

        void CreatePath()
        {
            string tile = KenneyMeshLibrary.Has(KenneyCatalog.PathStraight)
                ? KenneyCatalog.PathStraight
                : KenneyCatalog.PathTile;
            if (KenneyMeshLibrary.Has(tile))
            {
                for (int i = 0; i < 16; i++)
                {
                    KenneyMeshLibrary.SpawnWalkable(tile, transform, new Vector3(0f, 0.01f, -14f + i * 2f));
                }

                return;
            }

            Material dirt = RuntimePrimitiveFactory.CreateMaterial(new Color(0.45f, 0.36f, 0.22f));
            for (int i = 0; i < 18; i++)
            {
                var slab = GameObject.CreatePrimitive(PrimitiveType.Cube);
                slab.name = "Path_" + i;
                slab.transform.SetParent(transform, false);
                slab.transform.position = new Vector3(0f, 0.025f, -14f + i * 1.15f);
                slab.transform.localScale = new Vector3(1.6f, 0.05f, 1.1f);
                slab.GetComponent<Renderer>().sharedMaterial = dirt;
            }
        }

        void CreateFarmPlots()
        {
            string dirt = KenneyCatalog.DirtRow;
            string[] planted =
            {
                KenneyCatalog.CropCarrot,
                KenneyCatalog.CropCornRipe,
                KenneyCatalog.CropWheatRipe,
                KenneyCatalog.CropCarrot
            };

            for (int row = 0; row < 4; row++)
            {
                Vector3 origin = new Vector3(-8f, 0.02f, -6f + row * 2.2f);
                if (KenneyMeshLibrary.Has(dirt))
                {
                    KenneyMeshLibrary.Spawn(dirt, transform, origin);
                    KenneyMeshLibrary.Spawn(dirt, transform, origin + new Vector3(2f, 0f, 0f));
                }

                if (KenneyMeshLibrary.Has(planted[row]))
                {
                    KenneyMeshLibrary.Spawn(planted[row], transform, origin + new Vector3(0.4f, 0f, 0f));
                    KenneyMeshLibrary.Spawn(planted[row], transform, origin + new Vector3(1.6f, 0f, 0f));
                }
            }
        }

        void CreateFarmhouse()
        {
            Vector3 basePos = new Vector3(0f, 0f, -18.2f);
            if (KenneyMeshLibrary.Has(KenneyCatalog.WallWood))
            {
                KenneyMeshLibrary.Spawn(KenneyCatalog.Doorway, transform, basePos + new Vector3(0f, 0f, 1.6f));
                KenneyMeshLibrary.Spawn(KenneyCatalog.WallWood, transform, basePos + new Vector3(-2f, 0f, 0f));
                KenneyMeshLibrary.Spawn(KenneyCatalog.Window, transform, basePos + new Vector3(2f, 0f, 0f));
                KenneyMeshLibrary.Spawn(KenneyCatalog.WallWood, transform, basePos + new Vector3(0f, 0f, -1.8f), Quaternion.Euler(0f, 180f, 0f), Vector3.one);
                if (KenneyMeshLibrary.Has(KenneyCatalog.Roof))
                {
                    KenneyMeshLibrary.Spawn(KenneyCatalog.Roof, transform, basePos + new Vector3(0f, 2.1f, 0f));
                }

                if (KenneyMeshLibrary.Has(KenneyCatalog.Chimney))
                {
                    KenneyMeshLibrary.Spawn(KenneyCatalog.Chimney, transform, basePos + new Vector3(-1.4f, 2.4f, -0.6f));
                }

                return;
            }

            Material wood = RuntimePrimitiveFactory.CreateMaterial(new Color(0.55f, 0.34f, 0.2f));
            Material roof = RuntimePrimitiveFactory.CreateMaterial(new Color(0.42f, 0.22f, 0.18f));
            CreateCube("HouseBase", new Vector3(0f, 1.2f, -18.2f), new Vector3(5.2f, 2.4f, 4.4f), wood);
            CreateCube("HouseRoof", new Vector3(0f, 2.85f, -18.2f), new Vector3(5.8f, 0.7f, 4.9f), roof);
        }

        void CreatePond()
        {
            if (KenneyMeshLibrary.Has(KenneyCatalog.River))
            {
                for (int i = 0; i < 4; i++)
                {
                    KenneyMeshLibrary.Spawn(KenneyCatalog.River, transform, new Vector3(12f + i * 0.1f, 0.01f, 4f + i * 2f));
                }

                return;
            }

            CreateCube("Pond", new Vector3(12.5f, 0.04f, 5.5f), new Vector3(7.2f, 0.08f, 4.6f),
                RuntimePrimitiveFactory.CreateMaterial(new Color(0.22f, 0.45f, 0.62f)));
        }

        void CreateShippingBox()
        {
            if (KenneyMeshLibrary.Has(KenneyCatalog.Stall))
            {
                KenneyMeshLibrary.Spawn(KenneyCatalog.Stall, transform, new Vector3(-4.4f, 0f, -12.2f));
            }
            else
            {
                CreateCube("ShippingBin", new Vector3(-4.4f, 0.55f, -12.2f), new Vector3(1.4f, 1.1f, 1.1f),
                    RuntimePrimitiveFactory.CreateMaterial(new Color(0.62f, 0.4f, 0.18f)));
            }

            if (KenneyMeshLibrary.Has(KenneyCatalog.Cart))
            {
                KenneyMeshLibrary.Spawn(KenneyCatalog.Cart, transform, new Vector3(-6.2f, 0f, -11.4f), Quaternion.Euler(0f, 35f, 0f), Vector3.one);
            }

            if (KenneyMeshLibrary.Has(KenneyCatalog.FoodBarrel))
            {
                KenneyMeshLibrary.Spawn(KenneyCatalog.FoodBarrel, transform, new Vector3(-3.6f, 0f, -10.6f));
            }
        }

        void ScatterTrees()
        {
            Vector3[] spots =
            {
                new Vector3(-14f, 0f, -10f),
                new Vector3(-16f, 0f, 4f),
                new Vector3(-10f, 0f, 14f),
                new Vector3(8f, 0f, 16f),
                new Vector3(18f, 0f, 8f),
                new Vector3(17f, 0f, -8f),
                new Vector3(-18f, 0f, -16f),
                new Vector3(14f, 0f, -18f),
                new Vector3(-6f, 0f, 18f),
                new Vector3(4f, 0f, -20f)
            };

            for (int i = 0; i < spots.Length; i++)
            {
                string path = KenneyCatalog.Trees[i % KenneyCatalog.Trees.Length];
                if (KenneyMeshLibrary.Has(path))
                {
                    KenneyMeshLibrary.Spawn(path, transform, spots[i]);
                }
                else
                {
                    CreateTree("Tree_" + i, spots[i]);
                }
            }
        }

        void ScatterRocks()
        {
            Vector3[] spots =
            {
                new Vector3(-8.5f, 0f, -6f),
                new Vector3(6.2f, 0f, -4.5f),
                new Vector3(9.4f, 0f, 10.2f),
                new Vector3(-12f, 0f, 8.5f),
                new Vector3(3.2f, 0f, 12.4f),
                new Vector3(-2.5f, 0f, 7.8f)
            };

            for (int i = 0; i < spots.Length; i++)
            {
                string path = KenneyCatalog.Rocks[i % KenneyCatalog.Rocks.Length];
                if (KenneyMeshLibrary.Has(path))
                {
                    KenneyMeshLibrary.Spawn(path, transform, spots[i]);
                }
                else
                {
                    var go = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                    go.name = "Rock_" + i;
                    go.transform.SetParent(transform, false);
                    go.transform.position = spots[i] + Vector3.up * 0.22f;
                    go.transform.localScale = new Vector3(0.7f, 0.38f, 0.62f);
                    go.GetComponent<Renderer>().sharedMaterial =
                        RuntimePrimitiveFactory.CreateMaterial(new Color(0.45f, 0.44f, 0.42f));
                }
            }
        }

        void ScatterFoliage()
        {
            Vector3[] bushes =
            {
                new Vector3(-5f, 0f, -8f),
                new Vector3(5.5f, 0f, -9f),
                new Vector3(7f, 0f, 2f),
                new Vector3(-11f, 0f, -2f)
            };
            for (int i = 0; i < bushes.Length; i++)
            {
                if (KenneyMeshLibrary.Has(KenneyCatalog.Bush))
                {
                    KenneyMeshLibrary.Spawn(KenneyCatalog.Bush, transform, bushes[i]);
                }
            }

            if (KenneyMeshLibrary.Has(KenneyCatalog.Windmill))
            {
                KenneyMeshLibrary.Spawn(KenneyCatalog.Windmill, transform, new Vector3(16f, 0f, -14f));
            }

            if (KenneyMeshLibrary.Has(KenneyCatalog.Tent))
            {
                KenneyMeshLibrary.Spawn(KenneyCatalog.Tent, transform, new Vector3(8.5f, 0f, -12f), Quaternion.Euler(0f, -25f, 0f), Vector3.one);
            }
        }

        void PlaceFences()
        {
            if (!KenneyMeshLibrary.Has(KenneyCatalog.Fence))
            {
                return;
            }

            for (int i = 0; i < 6; i++)
            {
                KenneyMeshLibrary.Spawn(KenneyCatalog.Fence, transform, new Vector3(-10f + i * 2f, 0f, -8.4f));
            }

            if (KenneyMeshLibrary.Has(KenneyCatalog.FenceGate))
            {
                KenneyMeshLibrary.Spawn(KenneyCatalog.FenceGate, transform, new Vector3(2.6f, 0f, -8.4f));
            }
        }

        void PlaceInteractables()
        {
            GameObject sign;
            if (KenneyMeshLibrary.Has(KenneyCatalog.Sign))
            {
                sign = KenneyMeshLibrary.Spawn(KenneyCatalog.Sign, transform, new Vector3(3.3f, 0f, -10.4f));
            }
            else
            {
                sign = CreateSign(new Vector3(3.3f, 0f, -10.4f), "Wickstead Hollow");
            }

            var signComp = sign.AddComponent<InteractableSign>();
            signComp.Message = "Wickstead Hollow — a quiet farm at the edge of the heath.";
            EnsureTrigger(sign, new Vector3(0f, 1f, 0f), new Vector3(1.6f, 2f, 0.8f));

            GameObject cot;
            if (KenneyMeshLibrary.Has(KenneyCatalog.Bed))
            {
                cot = KenneyMeshLibrary.Spawn(KenneyCatalog.Bed, transform, new Vector3(-3.7f, 0f, -16.8f));
            }
            else
            {
                cot = CreateCot(new Vector3(-3.7f, 0f, -16.8f));
            }

            cot.AddComponent<InteractableSleepSpot>();
            EnsureTrigger(cot, new Vector3(0f, 0.4f, 0f), new Vector3(1.4f, 1.1f, 2.2f));

            GameObject crate;
            if (KenneyMeshLibrary.Has(KenneyCatalog.Crate))
            {
                crate = KenneyMeshLibrary.Spawn(KenneyCatalog.Crate, transform, new Vector3(-3.2f, 0f, -11.1f));
            }
            else
            {
                crate = CreateCube("Crate", new Vector3(-3.2f, 0.4f, -11.1f), new Vector3(0.8f, 0.8f, 0.8f),
                    RuntimePrimitiveFactory.CreateMaterial(new Color(0.5f, 0.32f, 0.16f)));
            }

            crate.AddComponent<InteractableChest>();
            EnsureTrigger(crate, Vector3.up * 0.4f, Vector3.one * 1.2f);
        }

        void PlaceNpc()
        {
            if (!KenneyMeshLibrary.Has(KenneyCatalog.NpcFemale))
            {
                return;
            }

            GameObject npc = KenneyMeshLibrary.Spawn(KenneyCatalog.NpcFemale, transform, new Vector3(5.2f, 0f, -12.6f), Quaternion.Euler(0f, -40f, 0f), Vector3.one);
            npc.name = "Villager";
        }

        static void EnsureTrigger(GameObject root, Vector3 center, Vector3 size)
        {
            BoxCollider box = root.GetComponent<BoxCollider>();
            if (box == null)
            {
                box = root.AddComponent<BoxCollider>();
            }

            box.isTrigger = true;
            box.center = center;
            box.size = size;
        }

        GameObject CreateTree(string name, Vector3 position)
        {
            var root = new GameObject(name);
            root.transform.SetParent(transform, false);
            root.transform.position = position;

            var trunk = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            trunk.name = "Trunk";
            trunk.transform.SetParent(root.transform, false);
            trunk.transform.localPosition = new Vector3(0f, 1.15f, 0f);
            trunk.transform.localScale = new Vector3(0.32f, 1.15f, 0.32f);
            trunk.GetComponent<Renderer>().sharedMaterial =
                RuntimePrimitiveFactory.CreateMaterial(new Color(0.36f, 0.24f, 0.14f));

            var canopy = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            canopy.name = "Canopy";
            canopy.transform.SetParent(root.transform, false);
            canopy.transform.localPosition = new Vector3(0f, 2.55f, 0f);
            canopy.transform.localScale = new Vector3(1.7f, 1.45f, 1.7f);
            canopy.GetComponent<Renderer>().sharedMaterial =
                RuntimePrimitiveFactory.CreateMaterial(new Color(0.22f, 0.48f, 0.24f));
            return root;
        }

        GameObject CreateSign(Vector3 position, string title)
        {
            var root = new GameObject("Sign_" + title.Replace(' ', '_'));
            root.transform.SetParent(transform, false);
            root.transform.position = position;

            var post = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            post.name = "Post";
            post.transform.SetParent(root.transform, false);
            post.transform.localPosition = new Vector3(0f, 0.7f, 0f);
            post.transform.localScale = new Vector3(0.12f, 0.7f, 0.12f);
            post.GetComponent<Renderer>().sharedMaterial =
                RuntimePrimitiveFactory.CreateMaterial(new Color(0.32f, 0.22f, 0.12f));

            var board = GameObject.CreatePrimitive(PrimitiveType.Cube);
            board.name = "Board";
            board.transform.SetParent(root.transform, false);
            board.transform.localPosition = new Vector3(0f, 1.35f, 0f);
            board.transform.localScale = new Vector3(1.5f, 0.7f, 0.08f);
            board.GetComponent<Renderer>().sharedMaterial =
                RuntimePrimitiveFactory.CreateMaterial(new Color(0.62f, 0.5f, 0.28f));
            return root;
        }

        GameObject CreateCot(Vector3 position)
        {
            var root = new GameObject("SleepCot");
            root.transform.SetParent(transform, false);
            root.transform.position = position;

            var mattress = GameObject.CreatePrimitive(PrimitiveType.Cube);
            mattress.name = "Mattress";
            mattress.transform.SetParent(root.transform, false);
            mattress.transform.localPosition = new Vector3(0f, 0.22f, 0f);
            mattress.transform.localScale = new Vector3(1.1f, 0.22f, 2.0f);
            mattress.GetComponent<Renderer>().sharedMaterial =
                RuntimePrimitiveFactory.CreateMaterial(new Color(0.78f, 0.74f, 0.62f));
            return root;
        }

        GameObject CreateCube(string name, Vector3 position, Vector3 scale, Material material)
        {
            var go = GameObject.CreatePrimitive(PrimitiveType.Cube);
            go.name = name;
            go.transform.SetParent(transform, false);
            go.transform.position = position;
            go.transform.localScale = scale;
            go.GetComponent<Renderer>().sharedMaterial = material;
            return go;
        }
    }

    /// <summary>
    /// Shared runtime materials for prototype primitives (URP or Built-in).
    /// </summary>
    public static class RuntimePrimitiveFactory
    {
        static Shader _cached;

        public static Material CreateMaterial(Color color, bool emissive = false)
        {
            Shader shader = ResolveShader();
            if (shader == null)
            {
                Debug.LogError("[Hearthroot] No usable shader found for prototype materials.");
                return new Material(Shader.Find("Hidden/InternalErrorShader") ?? Shader.Find("Sprites/Default"));
            }

            var mat = new Material(shader);
            Tint(mat, color);
            if (emissive)
            {
                if (mat.HasProperty("_EmissionColor"))
                {
                    mat.EnableKeyword("_EMISSION");
                    mat.SetColor("_EmissionColor", color * 0.45f);
                }

                if (mat.HasProperty("_Emission"))
                {
                    mat.SetColor("_Emission", color * 0.45f);
                }
            }

            return mat;
        }

        public static void Tint(Material mat, Color color)
        {
            if (mat == null)
            {
                return;
            }

            if (mat.HasProperty("_BaseColor"))
            {
                mat.SetColor("_BaseColor", color);
            }

            if (mat.HasProperty("_Color"))
            {
                mat.SetColor("_Color", color);
            }

            mat.color = color;
        }

        static Shader ResolveShader()
        {
            if (_cached != null)
            {
                return _cached;
            }

            _cached = Shader.Find("Universal Render Pipeline/Unlit")
                      ?? Shader.Find("Universal Render Pipeline/Lit")
                      ?? Shader.Find("Sprites/Default")
                      ?? Shader.Find("Unlit/Color")
                      ?? Shader.Find("Standard")
                      ?? Shader.Find("Hidden/InternalErrorShader");
            return _cached;
        }
    }
}
