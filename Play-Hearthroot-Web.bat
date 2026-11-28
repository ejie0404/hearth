@echo off
title Hearthroot Web3 Monorepo (API + Web)
cd /d "D:\Farm Game V2"
echo Starting Hearthroot API (:8080) and Web (:5173)...
start "" http://localhost:5173
npm run dev
