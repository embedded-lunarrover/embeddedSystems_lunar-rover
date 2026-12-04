// Adapted from folio-2025 by Bruno Simon (MIT), without the Draco/KTX2 loaders this project does not need,
// with the loading progress that fills the intro ring.
// See THIRD_PARTY_NOTICES.md

import * as THREE from 'three/webgpu'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export class ResourcesLoader
{
    constructor()
    {
        this.loaders = {
            gltf: new GLTFLoader(),
            texture: new THREE.TextureLoader()
        }
    }

    // files: [ [ name, path, loader type, optional modifier ] ]; onProgress(loaded bytes ratio 0..1)
    load(files, onProgress = null)
    {
        const progress = files.map(() => 0)
        const update = () => onProgress?.(progress.reduce((sum, value) => sum + value, 0) / files.length)

        return Promise.all(
            files.map(([ name, path, type, modifier ], i) =>
                this.loaders[type].loadAsync(path, (event) =>
                {
                    if(event.lengthComputable && event.total)
                    {
                        progress[i] = event.loaded / event.total
                        update()
                    }
                }).then((resource) =>
                {
                    modifier?.(resource)
                    progress[i] = 1
                    update()
                    return [ name, resource ]
                })
            )
        ).then(Object.fromEntries)
    }
}
