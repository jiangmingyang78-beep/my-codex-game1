window.BENCHMARK_DATA = {
  "lastUpdate": 1798863959243,
  "repoUrl": "https://github.com/jiangmingyang78-beep/my-codex-game1",
  "entries": {
    "Emberwood optimization stack": [
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "caaeebfaab1c9633ca48975b83edb88d5bc5e462",
          "message": "Add layered optimization gates and visual approvals (#24)\n\nCo-authored-by: Codex <codex@openai.com>",
          "timestamp": "2026-12-11T20:34:22-05:00",
          "tree_id": "eab0d2963119496211f54b9fb63cc0177732cebc",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/caaeebfaab1c9633ca48975b83edb88d5bc5e462"
        },
        "date": 1797039850850,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 171.0283203125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 993.421875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2600559999998495,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "c0f73ce93675b4a5da8c058ca6eb2e78720f7f63",
          "message": "Compare performance against a paired base run (#32)\n\n* Compare performance against a paired base run\n\n* Register the CI benchmark entry point\n\n---------\n\nCo-authored-by: Codex <codex@openai.com>",
          "timestamp": "2026-12-11T23:19:10-05:00",
          "tree_id": "673c85b7a92a81447fd7cf2738567fc5d90dc1b9",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/c0f73ce93675b4a5da8c058ca6eb2e78720f7f63"
        },
        "date": 1797049349245,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 171.0283203125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 993.421875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.3171899999999823,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "31db627dd992a773dc4b29f00ba6e3da7b59e599",
          "message": "Fix remaining browser regressions blocking Pages release (#31)\n\n* Keep Adventure equipment clear of touch controls and await kiln reopen\n\n* Wait for hearth recovery without driving extra render frames\n\n* Observe Scud motion on rendered frames in browser smoke tests\n\n* Stabilize save preview and campfire timing and align Linux screenshots with main\n\nUnload the source game before a fresh import and verify the preview and keyboard focus separately. Pause the clock before the measured world starts. Use the independently verified main Chromium renders for both contract panels without changing comparison settings.\n\n* Reuse exact flow solutions when revisiting a goal\n\nKeep bounded per-field copies of full solves. Compare every cost before restoring distances and successors, leaving incremental tie-breaking and the simulation performance gate intact.\n\n* Observe visible waxwing peck frames on scene updates within the original deadline\n\n* Reuse bounded observer sight masks across nearby tiles until geometry changes\n\n* Pause the fishing fixture clock before restoring the game world\n\n* Avoid completing unused flow paths on moving goals before release verification\n\n* Capture Space taps between Phaser updates and clear pending attacks on screen changes\n\n* Wait for the Tengu Fan save receipt before reading its checkpoint",
          "timestamp": "2026-12-13T08:38:35-05:00",
          "tree_id": "31bc76d40953bdfddc0d89c082ff2f4cacf14888",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/31db627dd992a773dc4b29f00ba6e3da7b59e599"
        },
        "date": 1797169197573,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 171.0302734375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 993.8349609375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2131049999999277,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "053128fb5d72f272f62324bbd2d3dd171be985ce",
          "message": "Integrate core systems optimizations (#25)\n\nIntegrate compatible optimizations for combat, weather, camp and plant systems, world generation, and pathfinding into the current architecture. Preserve the trait HUD, atomic AI, and cold-fire systems.",
          "timestamp": "2026-12-13T09:33:26-05:00",
          "tree_id": "85d2921d36ac4238db8096d39b8b688d6d044edb",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/053128fb5d72f272f62324bbd2d3dd171be985ce"
        },
        "date": 1797172556458,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 171.4296875,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 994.9111328125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.22338799999999992,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "32d8135a63ef8594d54a6651d191e70253766abc",
          "message": "Integrate Phaser rendering optimizations (#26)\n\nIntegrate compatible Phaser rendering and texture optimizations. Preserve the current native lighting pipeline and art variants, including the dusk ptarmigan. Keep the ice fishing drawing table and skip redundant adjacent brush assignments.",
          "timestamp": "2026-12-13T12:07:23-05:00",
          "tree_id": "1c0bc47724b84bfe44a7ab78c569df51d5a37348",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/32d8135a63ef8594d54a6651d191e70253766abc"
        },
        "date": 1797181715305,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 171.521484375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 995.474609375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.1957270000000335,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "046563a497b06e85ab05b62914acb7dcd64e69a3",
          "message": "Integrate UI and session optimizations (#27)\n\nReduce repeated work in HUD controls, menus, the journal, feedback settings, and seasonal title art. Keep Trait subscriptions and the existing keyboard and focus behavior.",
          "timestamp": "2026-12-13T13:01:50-05:00",
          "tree_id": "1de4acaf9228a11c407268013daf119853478c7e",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/046563a497b06e85ab05b62914acb7dcd64e69a3"
        },
        "date": 1797185025033,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 171.5205078125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 996.10546875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.379703999999947,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "2e3827a706de59255a2fd7322f9f5855132eb5b0",
          "message": "Optimize Survival and restore input immediately after closing dialogs (#28)\n\n* Integrate compatible standalone survival optimizations\n\n* Route live simulation through the hot-swapped prototype and verify HUD and donation updates\n\n* Resume Survival input when closing settings or the pack and guard against late close events\n\n---------\n\nCo-authored-by: Codex <codex@openai.com>",
          "timestamp": "2026-12-14T04:35:18-05:00",
          "tree_id": "c28e4eeb28bec665ed44ff2359d1b1616adf965b",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/2e3827a706de59255a2fd7322f9f5855132eb5b0"
        },
        "date": 1797241035386,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 172.271484375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 996.8642578125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.34034700000006524,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "jiangmingyang78-beep",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "jiangmingyang78@gmail.com",
            "name": "jiangmingyang78-beep",
            "username": "jiangmingyang78-beep"
          },
          "distinct": true,
          "id": "eda5f75ed17d447fb473859e4339e637b618e741",
          "message": "Gate Pages on a single verified build and shard strict browser checks",
          "timestamp": "2026-12-14T09:33:17-05:00",
          "tree_id": "1266653d44ac78d008e724229b735cd3daa479ef",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/eda5f75ed17d447fb473859e4339e637b618e741"
        },
        "date": 1797260265815,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 172.275390625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 996.904296875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2059470000000374,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "distinct": false,
          "id": "49eef2775b8261ab15ae3b68c1d2ba785947842b",
          "message": "Route strike, crystal pulse and loot rules through simulation hooks\n\nResolve polarity at the original hit site, record shatter and kill chains separately, and roll drops after the kill callback. Dispatch optional after-step handlers after the director without moving the existing feature tick.",
          "timestamp": "2026-12-14T12:26:00-05:00",
          "tree_id": "2e727078c915e706275ec82be7ee77d1b0c9dd6d",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/49eef2775b8261ab15ae3b68c1d2ba785947842b"
        },
        "date": 1797272690836,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 172.28125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 997.19140625,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.25748200000009547,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "0099ad375c5fac9b098fcdb884ac3c976dc1c5c3",
          "message": "Route remaining ink simulation dependencies through feature hooks (#34)\n\n- Route gesture commands, enemy and projectile polarity, hit absorption, rift interactions, chemistry and bursts through the simulation registry.\n- Preserve the two absorption phases, charged rift priority and existing burst entry point.\n- Move shared literal types into core and re-export them from the ink configuration.\n- Enforce the core and systems boundary for runtime and type imports, including inline type aliases. Keep defaultFeatures.ts as the sole composition root.",
          "timestamp": "2026-12-14T15:17:17-05:00",
          "tree_id": "7a7459b11990335f12572e94f31f0da45bc8a27d",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/0099ad375c5fac9b098fcdb884ac3c976dc1c5c3"
        },
        "date": 1797281483757,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 172.271484375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 997.1904296875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2189260000000104,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "1e7dcf0704826748d6d083adb88863db45545280",
          "message": "Extract telegraph resolution, world placement and toast scheduling (#37)\n\n- Move attack resolution, viewport checks and deferred warning ordering into a reusable telegraph frame.\n- Separate resource placement and tree scattering while preserving the existing RNG streams and tile reservation order.\n- Extract toast merging, eviction and expiry while keeping the existing channel references and animation callbacks.\n- Add eight regression tests for timing, ordering, placement and queue boundaries.\n- Remove all file-length exceptions and obsolete empty-catch allowances from the hygiene baseline.",
          "timestamp": "2026-12-15T00:05:48-05:00",
          "tree_id": "f08b6680f5ffd1dbc82605f4fdbbe48b9f9b708d",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/1e7dcf0704826748d6d083adb88863db45545280"
        },
        "date": 1797312561368,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 165.380859375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 999.35546875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.19839899999999489,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "dc6f882ed48e38384dc69ffeb020b61a008720a2",
          "message": "Stabilize Ink Stage IV and Agni altar E2E checks under slow rendering (#40)\n\nSample exact ink stage visibility throughout the existing deadline and verify the stage IV cap.\nDrive the altar in bounded frame steps and check the saved job and aura across the last production tick.",
          "timestamp": "2026-12-15T01:42:47-05:00",
          "tree_id": "1f88ba6aaffa3984df38e32fc6c1408523562faf",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/dc6f882ed48e38384dc69ffeb020b61a008720a2"
        },
        "date": 1797318942754,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 165.3837890625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 999.357421875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.35301800000002004,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "e4aa0e7f6661de4a099bb53864384234ccac293e",
          "message": "Plan browser shards alongside verification and guard mobile touch coordinates (#41)\n\nMerge codex/ci-critical-path into main.",
          "timestamp": "2026-12-15T03:01:38-05:00",
          "tree_id": "8a992f5e9166044f624d6dca46b5050028f4b960",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/e4aa0e7f6661de4a099bb53864384234ccac293e"
        },
        "date": 1797323095957,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 165.5361328125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 999.5048828125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.21336999999994077,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "09e67c61e590f614ba001f4f169b4b0adb7cbb62",
          "message": "Fix Ink IV trace switches and redact diagnostic output (#43)\n\nAdd bounded opt-in local diagnostics, parse explicit booleans and keep paths, device names and raw trace payloads out of Ink reports. Cover both trace modes with a production Chromium test.",
          "timestamp": "2026-12-15T04:15:25-05:00",
          "tree_id": "0832b3a7297cf38c4d4e3008407f8fee2a5a0324",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/09e67c61e590f614ba001f4f169b4b0adb7cbb62"
        },
        "date": 1797327465274,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 165.533203125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 999.4833984375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2198470000000725,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "1f0fcba665cac4612fb4d7a14a31c7e77e460185",
          "message": "Bake opaque terrain normals without Canvas readback (R11) (#46)\n\nUse the existing palette indices to bake lit ground and water tiles. Keep the Canvas fallback for alpha, quarry and unlit textures. Verify diffuse and normal bytes, readback counts and lighting transitions in Chromium.",
          "timestamp": "2026-12-15T05:52:03-05:00",
          "tree_id": "c1ba7e985296a6a4f667a557d775e0825aa66fae",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/1f0fcba665cac4612fb4d7a14a31c7e77e460185"
        },
        "date": 1797334532574,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 165.751953125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 999.7177734375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.21815600000002178,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "27bfd1de550bb352b013bf2b74fda1edcf54aff1",
          "message": "Analyze GitHub Actions critical paths and browser timing by attempt (#44)\n\nSeparate current executions from copied jobs on partial reruns. Keep timing analysis read-only.",
          "timestamp": "2026-12-15T07:23:02-05:00",
          "tree_id": "09969fb3c81e02d3cf33aedbdf2c53fb96a6e58f",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/27bfd1de550bb352b013bf2b74fda1edcf54aff1"
        },
        "date": 1797338816240,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 165.7509765625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 999.70703125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.3569240000001628,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "3f0981a0eb44c82a466f95055fe5baba8d29d172",
          "message": "Observe equivalent branch push checks without skipping validation (#45)\n\nObserve equivalent push checks while preserving the full health gate by default.",
          "timestamp": "2026-12-15T08:41:59-05:00",
          "tree_id": "2262bb8c0b7c566a08338187b877469ec4976dc2",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/3f0981a0eb44c82a466f95055fe5baba8d29d172"
        },
        "date": 1797343461579,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 165.7509765625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 999.7177734375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.22658799999999246,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "02113931186995e6304d469e330b425e5c7181cc",
          "message": "Replay browser file timings and opt into verified same-build shard comparisons (#47)\n\nKeep native browser sharding as the default and allow reviewed manual comparisons on main.",
          "timestamp": "2026-12-15T09:17:03-05:00",
          "tree_id": "e09304c65ee6bac56128750aadc51dd536831357",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/02113931186995e6304d469e330b425e5c7181cc"
        },
        "date": 1797345747603,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 165.7529296875,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 999.7216796875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.3507529999999406,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "c78ec916c216c1eb3d731465d4251fe5d6daecc8",
          "message": "Skip superseded Pages candidates before verification and browser jobs (#48)\n\nStop confirmed stale Pages candidates before heavy jobs and retain all final deployment checks.",
          "timestamp": "2026-12-15T09:59:46-05:00",
          "tree_id": "34e7580dfe00c9085d90c040542646143623dca5",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/c78ec916c216c1eb3d731465d4251fe5d6daecc8"
        },
        "date": 1797348283702,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 165.7529296875,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 999.72265625,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.1840940000000728,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "75743e9ac33073b086a7373337961dde61cbffe8",
          "message": "Add headless timeline contracts and atomic browser recovery (#49)\n\n* Add headless timeline contracts and recoverable atomic browser storage\n\n* Narrow internal timeline exports and make browser test imports discoverable",
          "timestamp": "2026-12-15T14:15:16-05:00",
          "tree_id": "048d09c61c4f2038f710325a311d0edeaad9ea2c",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/75743e9ac33073b086a7373337961dde61cbffe8"
        },
        "date": 1797363429937,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 165.7529296875,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 999.734375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.265920000000051,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "5cd83188e9cf90802e1edba5234e20d0e4c30943",
          "message": "Publish v6 localStorage manifests and recover cross-tab shard transfers (#50)",
          "timestamp": "2026-12-15T15:42:20-05:00",
          "tree_id": "da639e9a13288eef1510ede4fc90dc078d9d7faa",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/5cd83188e9cf90802e1edba5234e20d0e4c30943"
        },
        "date": 1797368711872,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 165.78125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 999.7314453125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2164620000000923,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "9ede8542af5664acdb53cf3583e112cf21fe0139",
          "message": "Add launch intents, era adapters and transactional transitions (#51)\n\n* Add explicit launch intents, transactional era transfers and independent E2E launch helpers\n\n* Preserve wind envelope and output trim, retain Vite probe URLs and record pack verification",
          "timestamp": "2026-12-15T19:00:15-05:00",
          "tree_id": "11c6cf5b6930f190fdded042bd4eca8117a14d0f",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/9ede8542af5664acdb53cf3583e112cf21fe0139"
        },
        "date": 1797380609888,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 157.796875,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 985.0185546875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2866349999999329,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "97d11cb5b130dfee4ba0d0c61c698f366c597663",
          "message": "Complete Stage D home menu and the camp-to-east-bank first cycle (#53)\n\nIntegrate camp omens, past plans, repair receipts and future deer traversal. Verify the first cycle, restoration, save recovery and the three legacy entries.",
          "timestamp": "2026-12-16T15:55:59+09:00",
          "tree_id": "4ef0b01c45c20ed45a7849623bcaff0ac6629801",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/97d11cb5b130dfee4ba0d0c61c698f366c597663"
        },
        "date": 1797406204193,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.212890625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 995.8203125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.21626999999989494,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "a6d6e66c31346970a10d2fc9ef6a361741aa1509",
          "message": "Merge pull request #52 from codex/integrate-640-main\n\nIntegrate Emberwood gameplay, wildlife, accessibility and regression coverage",
          "timestamp": "2026-12-16T17:52:12+09:00",
          "tree_id": "c4182c3a985f6b7bc02907e8e0af47c1be236ec4",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/a6d6e66c31346970a10d2fc9ef6a361741aa1509"
        },
        "date": 1797419944981,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 157.3515625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1007.45703125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.23030799999992269,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "766bf3b0d20d5dda64c1d89491a80d082e86e5f1",
          "message": "ci: set a 2.0 ms development budget for Adventure tick P95 (#64)\n\n* ci: set an independent 2 ms development budget for Adventure tick P95\n\n* test: include simulation budget cases in the existing unit suite",
          "timestamp": "2026-12-17T15:23:03-05:00",
          "tree_id": "4c1311412ccf995a65940b77ad9435878e451713",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/766bf3b0d20d5dda64c1d89491a80d082e86e5f1"
        },
        "date": 1797540584352,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.3173828125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1010.71484375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2627149999999574,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "022be246414be8258cb2d34277f096e68843f541",
          "message": "ci: retain the 2.0 ms Adventure budget without relative performance alerts (#68)",
          "timestamp": "2026-12-17T19:41:29-05:00",
          "tree_id": "bdf3f54ef93b8ac5fa75357afe26d7d056993d94",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/022be246414be8258cb2d34277f096e68843f541"
        },
        "date": 1797556125078,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.3203125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1010.72265625,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2036790000000792,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "951957dd9a1a39fec9aa904d2db154b2a70b43d9",
          "message": "game: let players reread the old cellar’s canal plans at camp (#69)",
          "timestamp": "2026-12-17T21:02:11-05:00",
          "tree_id": "470812431f3749d45ac7fab6476edad88ad023ca",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/951957dd9a1a39fec9aa904d2db154b2a70b43d9"
        },
        "date": 1797560943865,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.318359375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.0263671875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.21519899999998415,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "35f4318d5477dc277dca0c14dde6f4fe3a8e4c6a",
          "message": "game: require an intentional east-bank observation in deer form (#70)\n\n* Record canal observations only on a deliberate look at the east bank\n\n* Record joint canal and deer verification",
          "timestamp": "2026-12-18T00:32:42-05:00",
          "tree_id": "163a043eb0c92b410aab5e1d9971c34b4bfc7e66",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/35f4318d5477dc277dca0c14dde6f4fe3a8e4c6a"
        },
        "date": 1797573432289,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.3173828125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.3642578125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.3382739999999558,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "4b75af2204f50021635bbbfb69cdc33c2255bc5b",
          "message": "docs: record Task 09 C1 legacy audit, N0 source alignment and owner rulings (#71)",
          "timestamp": "2026-12-18T01:45:01-05:00",
          "tree_id": "abd61df602f7932d32216aa6af2ef2f279eefb8c",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/4b75af2204f50021635bbbfb69cdc33c2255bc5b"
        },
        "date": 1797578024867,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.318359375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.3642578125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.25819699999999557,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "e275fb7da30a48c97cbc317bc2dcf5aa75b50f53",
          "message": "Merge pull request #72 from jiangmingyang78-beep/work/ci-loach-frame-stability\n\ntest(forest-edge): stabilize Amberstripe Brook Loach frame sampling",
          "timestamp": "2026-12-18T06:29:55-05:00",
          "tree_id": "5c057cc8d69f622f97361759cc1aa70e831a53c1",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/e275fb7da30a48c97cbc317bc2dcf5aa75b50f53"
        },
        "date": 1797594924252,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.318359375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.3662109375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.20390000000020336,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "ec83c5f5936fa98c4e4a4008089a83bef46a5b0e",
          "message": "Merge pull request #73 from jiangmingyang78-beep/work/f0-a-golden-content-flags\n\nF0-A: Pin canal and herd golden tests and isolate future content flags",
          "timestamp": "2026-12-18T08:40:54-05:00",
          "tree_id": "0df1b285aac342b568e1caeff6dc0239e600910c",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/ec83c5f5936fa98c4e4a4008089a83bef46a5b0e"
        },
        "date": 1797602857149,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.3173828125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.365234375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2070489999999836,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "7e0dc14c5599d0ad6743e4973baf5f4b62c14814",
          "message": "Merge pull request #75 from jiangmingyang78-beep/work/ai-workflow\n\ndocs: align AI task dispatch, verification and handoffs",
          "timestamp": "2026-12-18T11:33:01-05:00",
          "tree_id": "aa4a8159688058b84c8df32a115598ee5e0a66d1",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/7e0dc14c5599d0ad6743e4973baf5f4b62c14814"
        },
        "date": 1797613126549,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.3193359375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.3681640625,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.3490120000001298,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "c70e2720900dabf163953bde4f9a87db5ecbc5de",
          "message": "Merge pull request #74 from jiangmingyang78-beep/work/f0-b\n\nF0-B: Discover nested content and validate schema and echo references",
          "timestamp": "2026-12-18T16:57:41-05:00",
          "tree_id": "26f4fd99d1d723cafc8bea00ff9e9b7419203408",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/c70e2720900dabf163953bde4f9a87db5ecbc5de"
        },
        "date": 1797632655509,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.3798828125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.494140625,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2886869999999817,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "c5a2858e931ce91b5466e7a32f64a62467a017c8",
          "message": "Merge pull request #76 from jiangmingyang78-beep/work/ai-rules\n\nUnify AI collaboration rules and scope verification to tested revisions",
          "timestamp": "2026-12-19T01:50:57-05:00",
          "tree_id": "31fa3cd8eaefc5cbff80e8e9d9334f10a68bc661",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/c5a2858e931ce91b5466e7a32f64a62467a017c8"
        },
        "date": 1797664514172,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.4990234375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.23028099999999085,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "e5db02744f5a5fecda8b96819fa7b9f56dd28533",
          "message": "Merge pull request #77 from jiangmingyang78-beep/work/f0-c\n\nF0-C: Enforce theme constraints in recursive content validation",
          "timestamp": "2026-12-19T03:03:27-05:00",
          "tree_id": "9452facaef6eeb6b7978d53c7d89af407538967f",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/e5db02744f5a5fecda8b96819fa7b9f56dd28533"
        },
        "date": 1797668831943,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.37890625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.5107421875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.21884799999997995,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "632e15d6a8d7252db32d23ed4dbd3999f31b4020",
          "message": "Merge pull request #78 from jiangmingyang78-beep/work/ai-rules-v2\n\nClarify Emberwood engineering decisions, CI evidence and independent review",
          "timestamp": "2026-12-19T04:25:02-05:00",
          "tree_id": "e559527de31c6928e5666f74214361289d562140",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/632e15d6a8d7252db32d23ed4dbd3999f31b4020"
        },
        "date": 1797673837298,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.37890625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.5078125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2126220000000103,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "0a6b46f3cfb75ec2f6770f3c7a87aa62e2353ab3",
          "message": "Merge pull request #79 from jiangmingyang78-beep/work/d7-observation-compat\n\nD7: verify canal observation history across repair, return and replay",
          "timestamp": "2026-12-19T12:50:04-05:00",
          "tree_id": "522f28800dba51065d4298f56339084f711878a2",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/0a6b46f3cfb75ec2f6770f3c7a87aa62e2353ab3"
        },
        "date": 1797704201503,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.37890625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.5126953125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.38547399999993104,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "8a7f0ab771b103a1d9239e131daab23ae5666ced",
          "message": "Merge pull request #80 from jiangmingyang78-beep/work/f0-d\n\ntest: verify F0-D histories and align playtest save scope with the owner decision",
          "timestamp": "2026-12-19T15:51:23-05:00",
          "tree_id": "665bb0a26a2be6121472fc229090221a5344a292",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/8a7f0ab771b103a1d9239e131daab23ae5666ced"
        },
        "date": 1797715025497,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.37890625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.51953125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.22269200000005185,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "1ffdcedb7bf5ce3d8c1765f02159fce1b8d9ad25",
          "message": "Merge pull request #81 from jiangmingyang78-beep/work/f0-e\n\nF0-E: validate explicit event parents on first delivery and recovery",
          "timestamp": "2026-12-20T04:39:23-05:00",
          "tree_id": "7e1952f31696701dbb5b38d09dc2110aeee0892f",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/1ffdcedb7bf5ce3d8c1765f02159fce1b8d9ad25"
        },
        "date": 1797761147398,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.3798828125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.6298828125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.35225199999990764,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "523fc07910ba420ccc17153d7fcc4d6d7103abb3",
          "message": "Merge pull request #82 from jiangmingyang78-beep/codex/survival-rng-isolation\n\nP0: Isolate Survival plant loot randomness from visual effects",
          "timestamp": "2026-12-20T05:56:34-05:00",
          "tree_id": "7f5ceb4db55e6af3ed6f21d050307095c4b22ee5",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/523fc07910ba420ccc17153d7fcc4d6d7103abb3"
        },
        "date": 1797765798260,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.380859375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.923828125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.27367900000001555,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "ffae9724abe9ac40a01f50cb898cb9b69f89fc8b",
          "message": "Merge pull request #83 from jiangmingyang78-beep/ci/skip-full-e2e-on-default-pr\n\nci: skip full 6-shard E2E on default PRs (use full-e2e label)",
          "timestamp": "2026-12-20T06:50:49-05:00",
          "tree_id": "71594f867d624cdc4ced8f14c673254e9c6dbda6",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/ffae9724abe9ac40a01f50cb898cb9b69f89fc8b"
        },
        "date": 1797769009483,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.3798828125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1011.91015625,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.21459500000003118,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "db481e0c27901dc4a5944bc3098cf7ba9e263419",
          "message": "Merge pull request #85 from jiangmingyang78-beep/work/p1-combat-feedback\n\nrefactor: separate combat, ink, audio, VFX, camera and survival feedback execution",
          "timestamp": "2026-12-20T07:48:35-05:00",
          "tree_id": "51b3fb95d99ddb105ff563c6a5c22f13485db568",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/db481e0c27901dc4a5944bc3098cf7ba9e263419"
        },
        "date": 1797773270971,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.4150390625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1012.74609375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.34633899999994355,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "66a861a1bacc3ba6852301766de8a5d501a33cfb",
          "message": "Merge pull request #93 from jiangmingyang78-beep/fix/windows-headless-smoke\n\nStabilize Windows ink hotkey smoke during title-screen save import",
          "timestamp": "2026-12-20T15:05:41-05:00",
          "tree_id": "3278741466bf3fd7406f39daa5b863acf9410e31",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/66a861a1bacc3ba6852301766de8a5d501a33cfb"
        },
        "date": 1797798499196,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.4033203125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1012.4423828125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2251579999999649,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "647a5e30fe1d0771e0c136fd60447f241ddaf9ed",
          "message": "Merge pull request #97 from jiangmingyang78-beep/feat/g2a-bird-data\n\nG2-A: Add noncombat bird data and aerial canopy observations",
          "timestamp": "2026-12-21T03:40:35-05:00",
          "tree_id": "dbf50e7d6a8d3a777408d68e0cff2187b44c31ba",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/647a5e30fe1d0771e0c136fd60447f241ddaf9ed"
        },
        "date": 1797844499358,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.404296875,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1012.4365234375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2872420000001057,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "8f08e0ed40b9f7bcc971f9a0398ae15e8adce128",
          "message": "Merge pull request #99 from jiangmingyang78-beep/feat/g3a-mech-weapons-data\n\nG3-A/B: Connect default-off mechanism weapons to camp and beacon transactions",
          "timestamp": "2026-12-21T04:18:10-05:00",
          "tree_id": "dd9de7ded67a03a0a7431ed6a88d554ef03165aa",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/8f08e0ed40b9f7bcc971f9a0398ae15e8adce128"
        },
        "date": 1797846166921,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.4033203125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1013.3896484375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.21150999999997566,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "450ccd58ea4e48fa419bf95afdca3d0db803c927",
          "message": "Merge pull request #100 from jiangmingyang78-beep/fix/g3-prompt-r-findings\n\nRecover G3 trips and paid canal work with mechanisms disabled (R-03 decision pending)",
          "timestamp": "2026-12-21T09:00:49-05:00",
          "tree_id": "5493bba5a3945ca368e8cf409efa64974296fdae",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/450ccd58ea4e48fa419bf95afdca3d0db803c927"
        },
        "date": 1797863212563,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.40234375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1013.587890625,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2855170000000271,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "96977f780e6f9913b70ec3e8e9f960223bba4d33",
          "message": "Merge pull request #101 from jiangmingyang78-beep/feat/g1c-wolf-scent-view\n\nG1-C: Add a standalone read-only wolf scent and territory Canvas view",
          "timestamp": "2026-12-21T11:17:26-05:00",
          "tree_id": "d2dc94c8b4958c38cf7e7e483d7f243b4a0e131e",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/96977f780e6f9913b70ec3e8e9f960223bba4d33"
        },
        "date": 1797871190314,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.40234375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1013.5830078125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.22327600000005532,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "28581b6e7e4ebc6ae3579dc12302945b14868558",
          "message": "Merge pull request #102 from jiangmingyang78-beep/feat/g2b-bird-canopy-view\n\nG2-B: Add a standalone read-only bird flight and canopy view",
          "timestamp": "2026-12-21T11:51:07-05:00",
          "tree_id": "e72fbae30bba852a40325b7d3b5b087d0059552e",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/28581b6e7e4ebc6ae3579dc12302945b14868558"
        },
        "date": 1797873673624,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.4052734375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1013.599609375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2066619999999375,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "b4a5887d3ef1648bb33ca14b6e98fd53dc994fe1",
          "message": "Merge pull request #106 from jiangmingyang78-beep/fix/input-cancel-and-short-press\n\nFix cancelled touch attacks, short E/Escape presses and Survival pointer buttons",
          "timestamp": "2026-12-21T14:35:27-05:00",
          "tree_id": "264653fe9e08b93f687eaef42abeadaf6b8e21a1",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/b4a5887d3ef1648bb33ca14b6e98fd53dc994fe1"
        },
        "date": 1797883485638,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.5625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1007.5419921875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.22254499999996824,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "ade2e988ee7b609ee4dac749c4cdbe620ff15e19",
          "message": "Merge pull request #111 from jiangmingyang78-beep/lab/webgl2-pixel-lighting-feedback\n\nAdd a development-only WebGL2 pixel lighting and feedback lab",
          "timestamp": "2026-12-22T04:25:25-05:00",
          "tree_id": "3086f9267c279e9b82609f57878b167a66cc46b5",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/ade2e988ee7b609ee4dac749c4cdbe620ff15e19"
        },
        "date": 1797932894098,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.5634765625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1007.5234375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.21774899999991248,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "cd1e75717fef81153d8eb0b91401250142b88073",
          "message": "Merge pull request #110 from jiangmingyang78-beep/chore/offline-pixel-pipeline\n\nAdd offline pixel asset checks and staging workflows",
          "timestamp": "2026-12-22T04:54:30-05:00",
          "tree_id": "9e96399e16fffee9ac880e176f3f2b7568a13f8f",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/cd1e75717fef81153d8eb0b91401250142b88073"
        },
        "date": 1797935004814,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.564453125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1009.7177734375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.21390299999995932,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "e76537b0c812712741a33f6e7292eec9ce8f7d70",
          "message": "Merge pull request #112 from jiangmingyang78-beep/feat/resident-basin-fog\n\nKeep Survival basin fog on resident terrain across chunk changes",
          "timestamp": "2026-12-22T09:43:25-05:00",
          "tree_id": "0b5d650cd01ac310b64daf1b0a67c4c64c8f9482",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/e76537b0c812712741a33f6e7292eec9ce8f7d70"
        },
        "date": 1797952134410,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.7099609375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1009.8681640625,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.1823029999999335,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "61628f58ae5c4a8565126d88b30aa053b40ec8ce",
          "message": "Merge pull request #113 from jiangmingyang78-beep/feat/adventure-prompt-clearance\n\nKeep Adventure interaction prompts clear of HUD and touch controls",
          "timestamp": "2026-12-22T10:40:00-05:00",
          "tree_id": "ac378d58bdaec95f892763fdd96cf3ee8154451f",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/61628f58ae5c4a8565126d88b30aa053b40ec8ce"
        },
        "date": 1797955569197,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.708984375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1010.4951171875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.3441179999999804,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "7dc6ed1a12b6a2bec8e3f0b61353880f61cd3a69",
          "message": "Merge pull request #116 from jiangmingyang78-beep/perf/audio-survival-procedural-cues\n\nperf(audio): synthesize twelve Survival clips and save 25,015 gzip bytes",
          "timestamp": "2026-12-22T13:34:07-05:00",
          "tree_id": "0c6ed314be47e99c9193aa5ac9c0ae30a5708874",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/7dc6ed1a12b6a2bec8e3f0b61353880f61cd3a69"
        },
        "date": 1797967124931,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 159.4814453125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 986.0849609375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2280639999999039,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "01bddaae8d9fd1f1188fb64a4bf284df8dd8ea3a",
          "message": "Merge pull request #118 from jiangmingyang78-beep/feat/pine-contact\n\nfeat(world): bend nearby pine crowns in Adventure and Eternal (R29 B4)",
          "timestamp": "2026-12-22T15:14:09-05:00",
          "tree_id": "4600e2aef9d5afacfefd24e5023e1f7066d734d9",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/01bddaae8d9fd1f1188fb64a4bf284df8dd8ea3a"
        },
        "date": 1797973195844,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 160.38671875,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 987.4716796875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.20036400000003596,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "5f702a0ec883b7292e4c99c45b11b3716c7ab377",
          "message": "Merge pull request #119 from jiangmingyang78-beep/feat/torch-surface-rims\n\nfeat(atmosphere): light visible wall and snow edges with cached torch rims (R29 B3)",
          "timestamp": "2026-12-22T16:51:46-05:00",
          "tree_id": "a847976fa9a625c6954b0b3d502beb6ddcdb5c93",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/5f702a0ec883b7292e4c99c45b11b3716c7ab377"
        },
        "date": 1797977825445,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 160.3876953125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 988.1318359375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.3444719999999961,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "bbb79681c7a4c402c03613f4282b66b20ff0fe38",
          "message": "Merge pull request #120 from jiangmingyang78-beep/feat/adventure-ground-response\n\nfeat(atmosphere): Adventure/Eternal 草丛分批绘制、近身响应与融水遮罩 (R29 B2)",
          "timestamp": "2026-12-22T17:42:19-05:00",
          "tree_id": "71b485a7a7a08e16aca8abb201941842e548536b",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/bbb79681c7a4c402c03613f4282b66b20ff0fe38"
        },
        "date": 1797980965232,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 160.3896484375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 989.708984375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.36384399999997186,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "4d869647ae88730ddfd21f76a28ca783dcecf0b6",
          "message": "Merge pull request #121 from jiangmingyang78-beep/fix/survival-eat-audio-receipt\n\nRestore only the current F meal cue on shared audio unlock. Cancel before blueprint controls stop key propagation. Preserve the existing synthesized phrases and voice limits.\n\nIndependent Prompt R review recommended approval at 9db4fab03a203a9f37e87c49a7f7f60845d32c63. Quality Gate 51196444773 passed on 7832b1523f10686192f42e51daec72d75745dd8c with 1549 unit tests. The original season suite passed 5/5 on both base and candidate. The flow-field timing outlier reproduced on base. No thresholds changed.",
          "timestamp": "2026-12-22T18:26:16-05:00",
          "tree_id": "e18073b6efeb9b32c35141a74dbd99298acb8d11",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/4d869647ae88730ddfd21f76a28ca783dcecf0b6"
        },
        "date": 1797983485068,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 160.8984375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 990.2314453125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.20924300000001494,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "1d1414e5947f067b062084bf99cdf30bea38b6cf",
          "message": "Merge pull request #133 from jiangmingyang78-beep/fix/survival-shadowed-circle-timing\n\ntest: synchronize stone circle, skunk animation and ink outline regressions",
          "timestamp": "2026-12-23T09:16:31-05:00",
          "tree_id": "335c5002d67f1fb2af10b68eba660dd87207783d",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/1d1414e5947f067b062084bf99cdf30bea38b6cf"
        },
        "date": 1798036962944,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 160.8994140625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 990.2412109375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.35887899999988804,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "ba897f809493222cea87a78f34bfcbeea1c8006d",
          "message": "Merge pull request #134 from jiangmingyang78-beep/work/development-discipline\n\nClarify development discipline in AGENTS.md while preserving existing review and verification requirements.\n\nIndependent read-only review passed at 25c772cd3f0da91fa6a56e56c434b004b7c7020a. Quality Gate 51359728504 and Game Health Check 51359728804 passed.",
          "timestamp": "2026-12-23T09:50:29-05:00",
          "tree_id": "a64bf8d60878911dfd208f78c6be915c3c7612e4",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/ba897f809493222cea87a78f34bfcbeea1c8006d"
        },
        "date": 1798038986705,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 160.900390625,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 990.240234375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.3693519999999353,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "3830e2270c068bce04bc1637491fe1913c57a31e",
          "message": "Merge pull request #149 from jiangmingyang78-beep/work/region-rollout-plan\n\nPlan parallel region rollout from camp and preserve progression gates",
          "timestamp": "2026-12-23T18:00:19-05:00",
          "tree_id": "a052ff8da79ce8c98c892fd914ebf442d6706c36",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/3830e2270c068bce04bc1637491fe1913c57a31e"
        },
        "date": 1798069760289,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 160.9296875,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 991.20703125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.3590849999998227,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "e7dbc1e90ad3c608607ba1ac8bd0d8fe1c083a0b",
          "message": "Merge pull request #152 from jiangmingyang78-beep/work/art-ground\n\n[Survival] Shade moss clearings and thread jade water through irregular banks",
          "timestamp": "2026-12-23T19:13:35-05:00",
          "tree_id": "532ac7bc7a7126b671118ffbe7410e24bc14fb2d",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/e7dbc1e90ad3c608607ba1ac8bd0d8fe1c083a0b"
        },
        "date": 1798072808171,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 161.04296875,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 991.3291015625,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.27085299999998824,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "d296c0f76f9f8b5cbf1e3f8a1ac07b1c873cd7b1",
          "message": "Merge pull request #162 from jiangmingyang78-beep/work/bow-audio-clock\n\ntest(survival): wait for bow playback to end before checking mute",
          "timestamp": "2026-12-24T04:48:34-05:00",
          "tree_id": "f4ddef67362c164d99ca9459ba5427479654c039",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/d296c0f76f9f8b5cbf1e3f8a1ac07b1c873cd7b1"
        },
        "date": 1798107806952,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.36328125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 988.6298828125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.3453620000000228,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "314ddf5596657a7223a5f4d0006b7347b6ade706",
          "message": "Merge pull request #151 from jiangmingyang78-beep/work/art-hero\n\n[Survival] Silhouette the teal hood and separate the boots and gold clasp",
          "timestamp": "2026-12-24T05:24:44-05:00",
          "tree_id": "d740fb85d4a62dacb3e098985bc39d9a46f1678a",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/314ddf5596657a7223a5f4d0006b7347b6ade706"
        },
        "date": 1798109703009,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.3583984375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 988.6337890625,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.32952000000000226,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "a9d988ed57628d359de188e86b59f4fad5bb2916",
          "message": "Merge pull request #163 from jiangmingyang78-beep/fix/survival-robot21-viewport\n\nRestore survival viewport and keyboard focus on entry and after refueling",
          "timestamp": "2026-12-25T04:10:51-05:00",
          "tree_id": "16ff5e6c2e309e0cbe4b7bbc8e1a70fb49201487",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/a9d988ed57628d359de188e86b59f4fad5bb2916"
        },
        "date": 1798191529332,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.3974609375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 988.6982421875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.21316699999999855,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "17db481461a9919bfc9a8f881614146fe61ad7b9",
          "message": "Merge #164: document Emberwood v1.2 proposal and owner decisions\n\ndocs: propose Emberwood v1.2 charter and allow modes, gameplay and technology to evolve",
          "timestamp": "2026-12-25T11:42:26-05:00",
          "tree_id": "168c96faa67f9e5fad86a90649489aaf7c599304",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/17db481461a9919bfc9a8f881614146fe61ad7b9"
        },
        "date": 1798218494320,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 158.39453125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 988.6953125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.25412599999981467,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "2c10fac9c5e4b9884c1b9a48a8ee19a9a0a79907",
          "message": "Merge pull request #179 from jiangmingyang78-beep/work/0.1-workspace\n\nCard 0.1: next/ workspace, pages and checks",
          "timestamp": "2026-12-31T01:08:45-05:00",
          "tree_id": "a19a5eda2f37282dd26cb730dcc5647ba50949e8",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/2c10fac9c5e4b9884c1b9a48a8ee19a9a0a79907"
        },
        "date": 1798698897630,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 159.2470703125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1194.126953125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2260150000000749,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "5af370eba7a9fb4e328ead8ed49c114d4d6fa826",
          "message": "Merge pull request #181 from jiangmingyang78-beep/ci/narrow-html-trigger\n\nFix browser matrix selection: narrow HTML trigger, widen source/e2e triggers",
          "timestamp": "2026-12-31T04:09:32-05:00",
          "tree_id": "1a0d6cd452ec80bdd20e6f00c6506489669827ee",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/5af370eba7a9fb4e328ead8ed49c114d4d6fa826"
        },
        "date": 1798709626925,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 159.2470703125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1194.11328125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.20735899999999674,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "03402d8e27208a8d9ae584db9ce544d8adf341ae",
          "message": "Merge pull request #185 from jiangmingyang78-beep/work/0.4-graybox\n\nCard 0.4: three grey-box scenes",
          "timestamp": "2026-12-31T10:19:36-05:00",
          "tree_id": "8ddf15ccd07a20c63f44f72a1b4637a8a7a44408",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/03402d8e27208a8d9ae584db9ce544d8adf341ae"
        },
        "date": 1798731835065,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 159.2470703125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1194.1220703125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.26360799999997653,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "488e2fac75c1091ec0114939e7baead04df10b46",
          "message": "Merge pull request #187 from jiangmingyang78-beep/work/0.5-graybox-fixes\n\nCard 0.5: go-to-lighthouse button, Past tree density, Present horizon terrain",
          "timestamp": "2026-12-31T14:44:53-05:00",
          "tree_id": "d3a7bce27e6aa7424835eeb82f198433a384070c",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/488e2fac75c1091ec0114939e7baead04df10b46"
        },
        "date": 1798747764182,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 159.2470703125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1194.1298828125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.26383000000009815,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "b65ce2f905d1d4cd2c344baec6ebacf270857d45",
          "message": "Merge pull request #188 from jiangmingyang78-beep/work/m1-cards\n\nAdd M1 task cards 1.1 to 1.6",
          "timestamp": "2026-12-31T17:19:16-05:00",
          "tree_id": "e1dc3781ee6afd98babf5e3a3dbf86d7bbd64099",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/b65ce2f905d1d4cd2c344baec6ebacf270857d45"
        },
        "date": 1798756715400,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 159.2470703125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1194.1142578125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.22829400000000533,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "dd23a0953e8374a9a935cffdbb973f7d8a90186b",
          "message": "Merge pull request #189 from jiangmingyang78-beep/work/1.1-combat-core\n\nPort the fury-survivors combat core to the Past (card 1.1)",
          "timestamp": "2026-12-31T18:31:19-05:00",
          "tree_id": "c24dd10d44ebddddbab436e5c443380e06d3d303",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/dd23a0953e8374a9a935cffdbb973f7d8a90186b"
        },
        "date": 1798761574866,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 159.2470703125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1194.126953125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.24550699999997505,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "ebaf09913d5a997d11c4b9084532fcb5a334fb96",
          "message": "Merge pull request #190 from jiangmingyang78-beep/work/ci-base-sha-fallback\n\nCI: fall back to default branch when BASE_SHA is unreachable",
          "timestamp": "2026-12-31T20:28:46-05:00",
          "tree_id": "1b12d0feeb8301d93a0bdc04bba81f07d6da46d4",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/ebaf09913d5a997d11c4b9084532fcb5a334fb96"
        },
        "date": 1798768372287,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 159.2470703125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1194.1044921875,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.27457699999990837,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "f9358e80ac4c4ed0fe0ab4ebd5ab6bb1ca627afb",
          "message": "Merge pull request #191 from jiangmingyang78-beep/work/1.2-snow-map-and-fire\n\nCard 1.2: snow map, fire light and a playable Past",
          "timestamp": "2026-12-31T22:13:29-05:00",
          "tree_id": "348d65a1fe887cd3a10b708afa7d9ecb00e40f96",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/f9358e80ac4c4ed0fe0ab4ebd5ab6bb1ca627afb"
        },
        "date": 1798774664786,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 159.2470703125,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1194.1083984375,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.20559499999990294,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "01faeef16bea4e18ef9430d9b47188cdd2aabd4f",
          "message": "Merge pull request #194 from jiangmingyang78-beep/work/ci-lna-and-crawl-poll\n\nCI: LNA exemption for test browser, poll rimewire crawl",
          "timestamp": "2027-01-01T16:47:50-05:00",
          "tree_id": "4566f0fd6ac11dc47a871a5b878232da5ec5eec8",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/01faeef16bea4e18ef9430d9b47188cdd2aabd4f"
        },
        "date": 1798841259031,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 157.521484375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1175.5478515625,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.2143110000000661,
            "unit": "ms"
          }
        ]
      },
      {
        "commit": {
          "author": {
            "email": "jiangmingyang78@gmail.com",
            "name": "EYG",
            "username": "jiangmingyang78-beep"
          },
          "committer": {
            "email": "noreply@github.com",
            "name": "GitHub",
            "username": "web-flow"
          },
          "distinct": true,
          "id": "a94415e3dcb7365399bab4ea7fc4bf0714dd7412",
          "message": "Merge pull request #195 from jiangmingyang78-beep/work/1.4-art-and-feel\n\nCard 1.4: pixel art, hit feedback and touch stick in the Past",
          "timestamp": "2027-01-01T23:05:23-05:00",
          "tree_id": "0332dec7559e4fab88802bdf331188b055b9ff3d",
          "url": "https://github.com/jiangmingyang78-beep/my-codex-game1/commit/a94415e3dcb7365399bab4ea7fc4bf0714dd7412"
        },
        "date": 1798863958847,
        "tool": "customSmallerIsBetter",
        "benches": [
          {
            "name": "bundle-max-single-js-gzip",
            "value": 157.5224609375,
            "unit": "KB"
          },
          {
            "name": "bundle-total-js-gzip",
            "value": 1175.564453125,
            "unit": "KB"
          },
          {
            "name": "simulation-tick-p95",
            "value": 0.25470499999994445,
            "unit": "ms"
          }
        ]
      }
    ]
  }
}