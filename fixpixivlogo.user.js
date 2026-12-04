// ==UserScript==
// @name         Danbooru - Fix Pixiv Logo
// @description  stolen i mean adapted from hdk's userscript
// @author       commentary request
// @version      1
// @namespace    dfsdsfdfsdfs
// @downloadURL  https://github.com/CommentaryRequest/booruscripts/raw/refs/heads/main/fixpixivlogo.user.js
// @updateURL    https://github.com/CommentaryRequest/booruscripts/raw/refs/heads/main/fixpixivlogo.user.js
// @match        *://*.donmai.us/*
// @run-at       document-start
// @resource     logo https://raw.githubusercontent.com/danbooru/danbooru/37f7af7bc484a4274782f257c3d79664a0d76692/public/images/pixiv-logo.png
// @grant        GM_getResourceURL
// ==/UserScript==

/* globals
  GM_getResourceURL
*/

const replacementUrl = GM_getResourceURL('logo');
const pattern = /\/packs\/static\/pixiv-logo-[a-z0-9]+\.png$/i;

function shouldReplace(img) {
  try {
    return pattern.test(new URL(img.src, location.href).pathname);
  }
  catch {
    return false;
  }
}

function replaceImg(img) {
  if (shouldReplace(img)) {
    img.src = replacementUrl;
  }
}

function replaceImgs(context = document) {
  context.querySelectorAll('img').forEach(replaceImg);
}

replaceImgs();

new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    if (mutation.type === 'childList') {
      for (const node of mutation.addedNodes) {
        if (node.nodeType === 1) {
          if (node.tagName === 'IMG') {
            replaceImg(node);
          }
          else {
            replaceImgs(node);
          }
        }
      }
    }
    else if (mutation.type === 'attributes') {
      if (mutation.target.tagName === 'IMG' && mutation.attributeName === 'src') {
        replaceImg(mutation.target);
      }
    }
  }
}).observe(document.documentElement, {
  childList: true,
  subtree: true,
  attributes: true,
});
