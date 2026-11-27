#if UNITY_EDITOR
using System.Collections.Generic;
using System.IO;
using Hearthroot.Core;
using NUnit.Framework;
using UnityEngine;

namespace Hearthroot.Tests
{
    public sealed class KenneyCatalogTests
    {
        [Test]
        public void AllResourcePaths_AreUniqueAndUnderKenneyRoot()
        {
            string[] paths = KenneyCatalog.AllResourcePaths();
            Assert.Greater(paths.Length, 20);

            var seen = new HashSet<string>();
            for (int i = 0; i < paths.Length; i++)
            {
                Assert.IsFalse(string.IsNullOrWhiteSpace(paths[i]));
                Assert.IsTrue(paths[i].StartsWith("Kenney/"));
                Assert.IsTrue(seen.Add(paths[i]), "duplicate path " + paths[i]);
            }
        }

        [Test]
        public void RecommendedScale_ShrinksFurnitureAndFood()
        {
            Assert.Less(KenneyCatalog.RecommendedScale(KenneyCatalog.Bed), 0.5f);
            Assert.Less(KenneyCatalog.RecommendedScale(KenneyCatalog.Crate), 0.5f);
            Assert.Less(KenneyCatalog.RecommendedScale(KenneyCatalog.FoodBarrel), 0.5f);
            Assert.AreEqual(1f, KenneyCatalog.RecommendedScale(KenneyCatalog.GroundGrass));
            Assert.AreEqual(1f, KenneyCatalog.RecommendedScale(""));
        }

        [Test]
        public void IsWalkable_OnlyTerrainAndDirtRows()
        {
            Assert.IsTrue(KenneyCatalog.IsWalkable(KenneyCatalog.GroundGrass));
            Assert.IsTrue(KenneyCatalog.IsWalkable(KenneyCatalog.PathStraight));
            Assert.IsTrue(KenneyCatalog.IsWalkable(KenneyCatalog.DirtRow));
            Assert.IsFalse(KenneyCatalog.IsWalkable(KenneyCatalog.Player));
            Assert.IsFalse(KenneyCatalog.IsWalkable(""));
        }

        [Test]
        public void ToFbxRelativePath_AppendsExtension()
        {
            Assert.AreEqual("Kenney/Trees/tree_default.fbx", KenneyCatalog.ToFbxRelativePath("Kenney/Trees/tree_default"));
            Assert.AreEqual("Kenney/Trees/tree_default.fbx", KenneyCatalog.ToFbxRelativePath("Kenney/Trees/tree_default.fbx"));
            Assert.AreEqual(string.Empty, KenneyCatalog.ToFbxRelativePath(" "));
        }

        [Test]
        public void CuratedFbxFiles_ExistOnDisk()
        {
            string root = Path.Combine(Application.dataPath, "_Game", "Resources");
            string[] paths = KenneyCatalog.AllResourcePaths();
            var missing = new List<string>();
            for (int i = 0; i < paths.Length; i++)
            {
                string relative = KenneyCatalog.ToFbxRelativePath(paths[i]).Replace('/', Path.DirectorySeparatorChar);
                string full = Path.Combine(root, relative);
                if (!File.Exists(full))
                {
                    missing.Add(full);
                }
            }

            Assert.IsEmpty(missing, "Missing FBX:\n" + string.Join("\n", missing));
        }
    }
}
#endif
