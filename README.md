<img src="screenshots/icon.svg" alt="" width="64" height="64">

# ModelCraft

Push, pull and think in three dimensions.

**[Website](https://getcadcraft.com/apps/modelcraft) | [Use it in your browser](https://getcadcraft.com/use/modelcraft) | [Download CadCraft Studio](https://getcadcraft.com/download#studio) | [Help and tutorials](https://getcadcraft.com/tutorials/modelcraft) | [News](https://getcadcraft.com/news) | [Suggest a feature](https://getcadcraft.com/suggest)**

[![ModelCraft 0.15.1](screenshots/paper.png)](https://getcadcraft.com/use/modelcraft)

<sub>ModelCraft 0.15.1 in the browser, dark theme. [A second view](screenshots/model.png).</sub>

ModelCraft is the 3D modeling for design app in the [CadCraft](https://getcadcraft.com) family: Fast push/pull modeling with groups, components, guides and inference snapping, for massing and early design.

## Try it in a minute

Nothing to install: it runs in the browser, and your files stay on your computer.

1. Open [getcadcraft.com/use/modelcraft](https://getcadcraft.com/use/modelcraft).
2. Press `R` for the Rectangle tool, click on the ground, type `4m,3m` and press Enter.
3. Press `P` for Push/pull, click the rectangle, type `3m` and press Enter to make a box.

Want something to run? [EXAMPLES.md](EXAMPLES.md) has 3 examples with the file, the steps and what you should see ([box volume](examples/model-box-volume/) is a good first one).

## Get it

CadCraft Studio carries all eight apps on the desktop. The browser edition is the same app as plain files for your own server.

| Platform | Status |
|---|---|
| [Browser](web/) | 0.15.1: `modelcraft-browser-edition-v0.15.1.zip` in [Releases](https://github.com/getcadcraft/modelcraft/releases), or build it from a clone ([BUILDING.md](BUILDING.md#the-browser-edition)) |
| Desktop: [Windows](windows/), [Linux](linux/) | In [CadCraft Studio 0.15.1](https://github.com/getcadcraft/studio/releases/tag/studio-v0.15.1) (installer, `.deb`, AppImage); not code-signed yet |
| [macOS](macos/) | In [CadCraft Studio 0.15.1](https://github.com/getcadcraft/studio/releases/tag/studio-v0.15.1) (universal disk image, signed and notarized by Apple) |
| [Android](android/) | The Studio APK, on the [download page](https://getcadcraft.com/download#studio) |
| [iPad](ios/) | From the App Store when it is released; not in the store yet |

## The rest of the family

ModelCraft is one of eight apps that share one desktop program, [CadCraft Studio](https://github.com/getcadcraft/studio): [CadCraft](https://github.com/getcadcraft/cadcraft), [BimCraft](https://github.com/getcadcraft/bimcraft), [MarkupCraft](https://github.com/getcadcraft/markupcraft), [TakeoffCraft](https://github.com/getcadcraft/takeoffcraft), [CivilCraft](https://github.com/getcadcraft/civilcraft), [DetailCraft](https://github.com/getcadcraft/detailcraft) and [PartCraft](https://github.com/getcadcraft/partcraft).

## Work on it

```sh
node devshell/serve.mjs     # Node 20.19 or newer, no packages; then open http://127.0.0.1:8000/
npm test                    # the app's tests; libraries are fetched by exact version
```

`app/` is the code in development (the same code on every platform; each release is a tag), `web/` `windows/` `linux/` `macos/` `ios/` `android/` hold what ships or builds it on each, `devshell/` runs it without the website (`devshell/README.md`), `tests/` and `fixtures/` are its tests and public sample files. How to contribute: [CONTRIBUTING.md](CONTRIBUTING.md); building from source: [BUILDING.md](BUILDING.md).

## License

Apache License 2.0 ([LICENSE](LICENSE), [NOTICE](NOTICE)). Libraries and their licenses: [THIRD_PARTY.md](THIRD_PARTY.md). Where the code comes from: [PROVENANCE.md](PROVENANCE.md). The names are trademarks; a fork must rename: [TRADEMARKS.md](TRADEMARKS.md).
