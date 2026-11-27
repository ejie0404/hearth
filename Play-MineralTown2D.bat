@echo off
title Hearthroot 2D
echo Starting Hearthroot 2D local server on http://localhost:8765 ...
start "" http://localhost:8765
py -m http.server 8765 --directory "D:\Farm Game V2\MineralTown2D"
