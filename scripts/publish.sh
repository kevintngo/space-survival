#!/bin/zsh
# Builds the game and puts the result on the gh-pages branch, which GitHub Pages serves.
set -e
cd "$(dirname "$0")/.."
npx vite build --emptyOutDir false > /dev/null
touch dist/.nojekyll
tree=$(mktemp -d)
trap 'git worktree remove --force "$tree" 2>/dev/null || true' EXIT
git worktree add --detach "$tree" > /dev/null 2>&1
cp -R dist "$tree.out"
cd "$tree"
git checkout --orphan pages-build > /dev/null 2>&1
git rm -rfq .
cp -R "$tree.out"/. .
rm -rf "$tree.out"
git add -A
git commit -qm "Publish ${1:-build}" -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
git push -f origin HEAD:gh-pages
cd - > /dev/null
git worktree remove --force "$tree"
git branch -D pages-build > /dev/null 2>&1 || true
