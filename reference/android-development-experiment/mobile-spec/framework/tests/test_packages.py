"""Package staging must use exact Git blobs and freshly compiled public exports."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

from engine import packages


class Staging(unittest.TestCase):
    def setUp(self):
        scratch = tempfile.TemporaryDirectory(dir=os.environ["PROJECT_LOCAL_HOME"])
        self.addCleanup(scratch.cleanup)
        self.home = Path(scratch.name)
        self.repo = self.home / "repo"
        self.repo.mkdir()
        self.git("init", "-q")
        self.work = self.home / "work"
        base = self.repo / "packages/base"
        base.mkdir(parents=True)
        (base / "package.json").write_text(json.dumps({
            "name": "@checks/base", "type": "module", "main": "./index.mjs",
        }))
        (base / "index.mjs").write_text("export const value = 4")
        (base / "index.d.mts").write_text("export declare const value: number")
        self.target = self.repo / "packages/target"
        self.target.mkdir()
        (self.target / "package.json").write_text(json.dumps({
            "name": "example", "type": "module",
            "exports": {".": {"types": "./dist/index.d.ts", "import": "./dist/index.js"}},
        }))
        (self.target / "tsconfig.json").write_text(json.dumps({
            "compilerOptions": {"module": "NodeNext", "strict": True, "skipLibCheck": True,
                                "declaration": True, "outDir": "./dist"},
            "include": ["index.ts"],
        }))
        (self.target / "index.ts").write_text(
            'import { value } from "@checks/base"; export const output: number = value * 2;'
        )
        (self.repo / "unrelated").write_text("outside the target")
        self.order = ["packages/base", "packages/target"]
        self.pin = self.commit()

    def git(self, *args):
        return subprocess.check_output(
            ["git", "-c", "user.name=Test", "-c", "user.email=test@example.invalid",
             "-c", "core.hooksPath=/dev/null", "-c", "commit.gpgsign=false", *args],
            cwd=self.repo, text=True,
        ).strip()

    def commit(self):
        self.git("add", ".")
        self.git("commit", "-qm", "fixture")
        return self.git("rev-parse", "HEAD")

    def run_js(self, work):
        return subprocess.check_output(
            ["node", "--input-type=module", "-e", 'import {output} from "example"; console.log(output)'],
            cwd=work, text=True,
        ).strip()

    def test_raw_snapshot_of_mixed_files_and_directories(self):
        bundle = self.repo / "standalone.js"
        bundle.write_text("globalThis.library = 42")
        extra = self.repo / "data"
        extra.mkdir()
        (extra / "fixed.bin").write_bytes(b"\0\x01")
        revision = self.commit()
        bundle.write_text("uncommitted edits")
        packages.snapshot(self.repo, revision, ["standalone.js", "data"], self.work)
        root = self.work / "source"
        self.assertEqual((root / "standalone.js").read_text(), "globalThis.library = 42")
        self.assertEqual((root / "data/fixed.bin").read_bytes(), b"\0\x01")
        self.assertFalse((root / "packages").exists())
        self.assertFalse((self.work / "node_modules").exists())
        with self.assertRaisesRegex(ValueError, "Missing source path"):
            packages.snapshot(self.repo, revision, ["data", "missing.js"], self.home / "missing")
        with self.assertRaisesRegex(ValueError, "distinct source paths"):
            packages.snapshot(self.repo, revision, ["data", "./data"], self.home / "duplicate")

    def test_runtime_only_commonjs_without_type_metadata(self):
        package = self.repo / "plain"
        package.mkdir()
        (package / "package.json").write_text('{"name":"example"}')
        (package / "index.js").write_text("exports.output = 7")
        revision = self.commit()
        packages.prepare(self.repo, revision, ["plain"], self.work, {}, declarations=False)
        self.assertEqual(self.run_js(self.work), "7")
        with self.assertRaisesRegex(ValueError, "Missing public export"):
            packages.prepare(self.repo, revision, ["plain"], self.home / "typed", {})

    def test_prebuilt_artifact_ignores_tsconfig_and_type_conditions(self):
        (self.target / "tsconfig.json").write_text("this must not be compiled")
        (self.target / "dist").mkdir()
        (self.target / "dist/index.js").write_text("export const output = 12")
        manifest = self.target / "package.json"
        info = json.loads(manifest.read_text())
        info["exports"]["."]["types@>=5.0"] = "./unused/index.d.ts"
        info["exports"]["./types"] = {"types": "./dist/absent.d.ts"}
        info["exports"]["./records"] = "./dist/records.d.ts"
        manifest.write_text(json.dumps(info))
        packages.prepare(self.repo, self.commit(), ["packages/target"], self.work, {},
                         declarations=False, build=False)
        self.assertEqual(self.run_js(self.work), "12")
        js = self.work / "source/packages/target/dist/index.js"
        js.unlink()
        with self.assertRaisesRegex(ValueError, "Missing public export"):
            packages.rebuild(self.work, ["packages/target"], declarations=False, build=False)

    def test_js_build_needs_fresh_js_but_no_declarations(self):
        config = self.target / "tsconfig.json"
        config.write_text(config.read_text().replace('"declaration": true', '"declaration": false'))
        packages.prepare(self.repo, self.commit(), self.order, self.work, {}, declarations=False)
        self.assertEqual(self.run_js(self.work), "8")
        staged = self.work / "source/packages/target"
        self.assertFalse((staged / "dist/index.d.ts").exists())
        (staged / "dist/stale.js").write_text("export const output = 42")
        package = staged / "package.json"
        package.write_text(package.read_text().replace("index.js", "stale.js"))
        with self.assertRaisesRegex(ValueError, "freshly emitted"):
            packages.rebuild(self.work, ["packages/target"], declarations=False)

    def test_public_import_and_independent_mutation(self):
        (self.target / "index.ts").write_text("uncommitted edits")
        packages.prepare(self.repo, self.pin, self.order, self.work, {})
        self.assertEqual(self.run_js(self.work), "8")
        self.assertFalse((self.work / "source/unrelated").exists())
        clone = self.home / "variant"
        shutil.copytree(self.work, clone, symlinks=True)
        variant = clone / "source/packages/target/index.ts"
        variant.write_text("export const output = 9")
        packages.rebuild(clone, ["packages/target"])
        self.assertEqual(self.run_js(clone), "9")
        self.assertEqual(self.run_js(self.work), "8")
        variant.write_text('export const output: number = "bad type"')
        with self.assertRaisesRegex(packages.CompilationError, "TS2322"):
            packages.rebuild(clone, ["packages/target"])
        self.assertEqual((self.target / "index.ts").read_text(), "uncommitted edits")
        self.assertFalse((self.target / "dist").exists())
        self.assertFalse((self.repo / "node_modules").exists())

    def test_stale_declarations_cannot_satisfy_a_build(self):
        path = self.target / "package.json"
        path.write_text(path.read_text().replace("index.d.ts", "stale.d.ts"))
        (self.target / "dist").mkdir()
        (self.target / "dist/stale.d.ts").write_text("export declare const output: number")
        with self.assertRaisesRegex(ValueError, "freshly emitted"):
            packages.prepare(self.repo, self.commit(), self.order, self.work, {})

    def test_tsgo_checks_the_same_public_surface(self):
        packages.prepare(self.repo, self.pin, self.order, self.work, {}, compiler="tsgo")
        self.assertEqual(self.run_js(self.work), "8")
        source = self.work / "source/packages/target/index.ts"
        source.write_text("export const output = 11")
        packages.rebuild(self.work, ["packages/target"], compiler="tsgo")
        self.assertEqual(self.run_js(self.work), "11")
        source.write_text('export const output: number = "bad type"')
        with self.assertRaisesRegex(packages.CompilationError, "TS2322"):
            packages.rebuild(self.work, ["packages/target"], compiler="tsgo")
        with self.assertRaisesRegex(ValueError, "Unsupported package compiler"):
            packages.rebuild(self.work, ["packages/target"], compiler="custom")

    def test_checked_root_cannot_mask_stale_subpath(self):
        path = self.target / "package.json"
        manifest = json.loads(path.read_text())
        manifest["exports"]["./extra"] = {
            "node": "./dist/stale.js",
            "default": "./dist/index.js",
        }
        path.write_text(json.dumps(manifest))
        with self.assertRaisesRegex(ValueError, "freshly emitted"):
            packages.prepare(self.repo, self.commit(), self.order, self.work, {})

    def test_requires_explicit_dependencies(self):
        with self.assertRaisesRegex(packages.CompilationError, "TS2307"):
            packages.prepare(self.repo, self.pin, ["packages/target"], self.work, {})
        explicit = self.home / "explicit"
        packages.prepare(self.repo, self.pin, ["packages/target"], explicit,
                         {"@checks/base": self.repo / "packages/base"})
        self.assertEqual(self.run_js(explicit), "8")

    def test_rejects_unpinned_or_unsafe_snapshots(self):
        for revision, inputs, work in [
            ("HEAD", self.order, self.home / "head"),
            (self.pin, ["../unrelated"], self.home / "escape"),
            (self.pin, self.order, self.repo / "generated"),
        ]:
            with self.subTest(work=work), self.assertRaises(ValueError):
                packages.prepare(self.repo, revision, inputs, work, {})
        (self.target / "link").symlink_to("../../unrelated")
        with self.assertRaisesRegex(ValueError, "Unsupported entry"):
            packages.prepare(self.repo, self.commit(), self.order, self.work, {})

    def test_output_directory_must_be_local(self):
        config = self.target / "tsconfig.json"
        config.write_text(config.read_text().replace("./dist", "../../../outer"))
        with self.assertRaises(ValueError):
            packages.prepare(self.repo, self.commit(), self.order, self.work, {})
        self.assertFalse((self.work / "outer").exists())


if __name__ == "__main__":
    unittest.main()
