# Third-party source notice

The initial browser racing engine modules in `src/` are adapted from **NFS 3D Racing Game** by Kaushikrudra:
https://github.com/Kaushikrudra/NFS-3D-Car-Racing

The upstream project states that it is distributed under the MIT License (see its README). Its code is used with attribution. This project retains the original author attribution and license notice. The VAZ-2107 model is a separate asset with its own CC BY 4.0 attribution in `model/CREDIT.txt`.


## Vehicle physics attribution

The Pacejka-style tyre force curve and parts of the fixed-step vehicle-dynamics approach in `src/car/CarController.js` are adapted from **Slipstream** by Tomislav Bacinger:
https://github.com/thompgt/slipstream

Slipstream is MIT-licensed. Its copyright and license notice are preserved in `LICENSE-SLIPSTREAM.txt`. The vehicle model has been adapted for the VAZ-2107 and the existing Cannon-es collision world; it is not a wholesale copy of the Slipstream application.


## Environment assets

The winter image-based lighting uses the **Snowy Forest** HDRI by Poly Haven, distributed under CC0: https://polyhaven.com/a/snowy_forest. The HDRI is loaded from Poly Haven's public asset CDN at runtime. The snow and asphalt detail textures are generated procedurally by this project.
