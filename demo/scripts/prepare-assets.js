// Turns the downloaded source assets in resources/ (not committed) into the web assets in static/.
//
//   resources/petavius-crater.glb  "Moon - Petavius crater" by Sebastian Sosnowski, CC BY 4.0
//                                   https://sketchfab.com/3d-models/moon-petavius-crater-ce9c009b517b421eab8c8429b536382f
//   resources/blue-marble-2002.png  NASA Blue Marble 2002 (public domain), 3840 px thumbnail from Wikimedia Commons
//   resources/nasa-curiosity-clean.glb  "NASA Curiosity (Clean)" by Thomas Flynn, CC BY 4.0
//                                   https://sketchfab.com/3d-models/nasa-curiosity-clean-0696a383f3e841d2b5c7636ee8a58aba
//   resources/lunar-ship-lk-lander.glb  "Lunar Ship LK LANDER" by leopro, CC BY 4.0
//                                   https://sketchfab.com/3d-models/lunar-ship-lk-lander-e8de5a44582d41e99fb1ebeed6664e4d
//
// Run once after downloading: npm run prepare-assets

import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, prune, textureCompress } from '@gltf-transform/functions'
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'

const resources = new URL('../resources/', import.meta.url)
const output = new URL('../static/', import.meta.url)

// Terrain: keep the surface mesh with its colour and normal maps, drop the black side skirt and the ORM map.
{
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    const document = await io.read(new URL('petavius-crater.glb', resources).pathname)

    for(const node of document.getRoot().listNodes())
        if(node.getName() === 'Petavius_ZB_LP_2_0')
            node.dispose()

    for(const material of document.getRoot().listMaterials())
    {
        material.setOcclusionTexture(null)
        material.setMetallicRoughnessTexture(null)
    }

    await document.transform(
        prune(),
        textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 90 })
    )

    await mkdir(new URL('terrain/', output), { recursive: true })
    await io.write(new URL('terrain/petavius.glb', output).pathname, document)
}

// Earth: the disc is about two degrees wide on screen, 2048 px is plenty.
{
    await mkdir(new URL('earth/', output), { recursive: true })
    await sharp(new URL('blue-marble-2002.png', resources).pathname)
        .resize(2048, 1024)
        .webp({ quality: 85 })
        .toFile(new URL('earth/blue-marble.webp', output).pathname)
}

// Rover: the model's rest pose is Curiosity stowed for cruise (wheels folded, mast down). Its only animation
// is the deployment sequence; its last frame is the driving configuration (six wheels on the ground at y = 0,
// mast up, 2.2 m tall). Bake that frame into the node transforms and drop the animation. The node hierarchy
// (rockers, bogies, steering, wheels) stays, src/Rover.js articulates it.
{
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    const document = await io.read(new URL('nasa-curiosity-clean.glb', resources).pathname)

    for(const animation of document.getRoot().listAnimations())
    {
        for(const channel of animation.listChannels())
        {
            const output = channel.getSampler().getOutput()
            const value = output.getElement(output.getCount() - 1, new Array(output.getElementSize()).fill(0))
            const node = channel.getTargetNode()
            const path = channel.getTargetPath()

            if(path === 'translation')
                node.setTranslation(value)
            else if(path === 'rotation')
                node.setRotation(value)
            else if(path === 'scale')
                node.setScale(value)
        }
        animation.dispose()
    }

    await document.transform(
        prune(),
        dedup(),
        textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88 })
    )

    await mkdir(new URL('rover/', output), { recursive: true })
    await io.write(new URL('rover/curiosity.glb', output).pathname, document)
}

// Lander: one 37k triangle mesh with 2048 px colour, normal, ORM and emissive maps. At the distances the
// camera sees it from, 1024 px is enough.
{
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    const document = await io.read(new URL('lunar-ship-lk-lander.glb', resources).pathname)

    await document.transform(
        prune(),
        dedup(),
        textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 88, resize: [ 1024, 1024 ] })
    )

    await mkdir(new URL('lander/', output), { recursive: true })
    await io.write(new URL('lander/lk-lander.glb', output).pathname, document)
}

console.log('Assets written to static/')
