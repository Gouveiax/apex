#!/bin/sh
# Compila e publica no GitHub Pages (branch gh-pages).
set -e
npm test && BASE=/apex/ npm run build
cp dist/index.html dist/404.html; touch dist/.nojekyll
P=$(mktemp -d); git worktree add -q --detach "$P" origin/gh-pages
find "$P" -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +
cp -r dist/. "$P"; git -C "$P" add -A
git -C "$P" commit -qm "Publica $(git rev-parse --short HEAD)" && git -C "$P" push -q origin HEAD:gh-pages
git worktree remove --force "$P"
