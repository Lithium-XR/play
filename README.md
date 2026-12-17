# Lithium@WASM

[Play S.T.A.L.K.E.R. in your browser](https://play.lithiumengine.org/)

[English](https://play.lithiumengine.org/en/) · [Українська](https://play.lithiumengine.org/uk/) · [Русский](https://play.lithiumengine.org/ru/) · [Français](https://play.lithiumengine.org/fr/) · [Deutsch](https://play.lithiumengine.org/de/)

Lithium is a non-commercial fan project that ports the X-Ray engine to C# and .NET. The browser build runs on your computer using WebAssembly and WebGPU. It reads game files from your drive without uploading them.

## What you need

Use a desktop browser with WebGPU and BC texture compression support, such as Chrome or Edge. You need a keyboard, a mouse and one of the original PC games installed.

- [S.T.A.L.K.E.R. Shadow of Chernobyl](https://www.gog.com/en/game/stalker_shadow_of_chernobyl)
- [S.T.A.L.K.E.R. Clear Sky](https://www.gog.com/en/game/stalker_clear_sky)
- [S.T.A.L.K.E.R. Call of Pripyat](https://www.gog.com/en/game/stalker_call_of_pripyat)

You can also [find the series on Steam](https://store.steampowered.com/franchise/stalker).

## Start a game

1. Open the [Lithium launcher](https://play.lithiumengine.org/) and choose your game folder. Select the directory containing `fsgame.ltx` and either `gamedata` or the `.db` archives.
2. Allow the browser to read the folder. Choose whether to use fullscreen and press **Play**. Lithium detects the game automatically.
3. In Chrome with keyboard capture enabled, tap **Esc** for the game menu or hold **Esc** for two seconds to leave fullscreen.

Saves and settings stay in your browser profile and are tied to the game folder name. To continue later, open the same site in the same browser profile and select the same folder. Clearing site data deletes browser saves.

## Moving from GitHub Pages

Close any running game first. Open [the new launcher](https://play.lithiumengine.org/) in the same browser profile, choose the same game folder and click **Bring over old saves**. Allow the pop-up. It copies the selected folder’s saves, thumbnails and settings between browser windows. The originals stay in the old browser profile. Existing saves and settings on the new site are kept.

If the pop-up is blocked or you’re changing browsers, [download a backup from the old site](https://lithium-xr.github.io/saves/). On the new site, choose **Saves and settings** → **Restore from file** and select the `.lithium` file. Repeat for each game folder. Keep the original site data until you have loaded your saves successfully.

For help, open **FAQ** in the launcher or [join the Lithium Discord](https://discord.gg/VkVvwyjXx3). When reporting a problem, include the game, browser, any mods and what happened just before the issue.

## About this repository

This repository publishes the browser launcher and [precompiled Lithium builds](https://github.com/Lithium-XR/play/releases). The browser build uses NVIDIA PhysX for physics and FMOD Studio by Firelight Technologies Pty Ltd. for audio.

Lithium is a fan-made modification and a derivative work based on the S.T.A.L.K.E.R. games developed and wholly owned by GSC Game World. Lithium is not affiliated with GSC Game World and is not an official GSC Game World product.
