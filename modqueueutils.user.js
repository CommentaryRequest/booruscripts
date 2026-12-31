// ==UserScript==
// @name         mod queue utils
// @namespace    http://tampermonkey.net/
// @version      26
// @description  in the modqueue
// @author       commentar reqeust
// @match        *://*.donmai.us/modqueue*
// @match        *://*.donmai.us/posts*
// @match        *://*.donmai.us/
// @match        *://127.0.0.1:3000/modqueue*
// @match        *://127.0.0.1:3000/posts*
// @match        *://127.0.0.1:3000/
// @icon         https://www.google.com/s2/favicons?sz=64&domain=donmai.us
// @updateURL    https://github.com/CommentaryRequest/booruscripts/raw/refs/heads/main/modqueueutils.user.js
// @downloadURL  https://github.com/CommentaryRequest/booruscripts/raw/refs/heads/main/modqueueutils.user.js
// @grant        unsafeWindow
// ==/UserScript==

/* globals
 $
 Danbooru
*/

//////////////////////////////////////////////////
// util
//////////////////////////////////////////////////

function iterate(callback)
{
    const previews = document.querySelectorAll("article.mod-queue-preview");
    previews.forEach(p => callback(p));
}

function isPostsPage()
{
    return Array.from(document.body.classList).includes("c-posts");
}

function createQueueBadge(className, tag)
{
    const span = document.createElement("span");
    span.innerText = humanizeTagName(tag);
    span.classList.add(className, "inline-block", "rounded", "px-2", "mb-1", "text-inverse");
    return span;
}

function getBadgeContainer(p)
{
    return p.querySelector("div.flex-col div.text-center");
}

function getViewMode()
{
    return localStorage.getItem("mqu_view") || "gallery";
}

//////////////////////////////////////////////////
// safe queue link
//////////////////////////////////////////////////

function safeQueueLink()
{
    const link = document.createElement("a");
    link.href = "/modqueue?search[tags]=is%3Asfw&mode=" + getViewMode();
    link.classList.add("py-1.5", "px-3");
    link.innerText = "[sfw]";
    document.querySelector("#subnav-modqueue").after(link);
}

//////////////////////////////////////////////////
// ai check button
//////////////////////////////////////////////////

function resetButton(button)
{
    button.removeAttribute("disabled");
    if (button.innerText == "oke wait") {
        button.innerText = "Check";
    }
}

function handleError(xhr, status, error)
{
    console.error(xhr, status, error);
    unsafeWindow.Danbooru.error("Network error");
}

function checkPost(resp, approveButton, checkButton)
{
    let aiGen = 0;
    let aiAssist = 0;
    let hasActive = false;
    const total = resp.length;
    for (const post of resp) {
        const metatags = post.tag_string_meta.split(" ");
        if (metatags.includes("ai-generated")) {
            aiGen++;
        } else if (metatags.includes("ai-assisted") && !metatags.includes("ai-generated_background")) {
            aiAssist++;
        }
        if (!post.is_pending && !post.is_flagged && !post.is_deleted) {
            hasActive = true;
        }
    }

    if (aiGen) {
        unsafeWindow.Danbooru.error(`AI-generated found! (${aiGen}/${total})`);
        checkButton.innerText = "AI-gen?";
    } else if (aiAssist) {
        unsafeWindow.Danbooru.error(`AI-assisted found! (${aiAssist}/${total})`);
        checkButton.innerText = "AI-assist?";
    } else if (!hasActive) {
        unsafeWindow.Danbooru.error("No active posts. Check artist profile.");
        checkButton.innerText = "No Active";
    } else {
        unsafeWindow.Danbooru.notice("ok");
    }

    if (aiGen || aiAssist || !hasActive) {
        approveButton.setAttribute("disabled", "disabled");
    }
}

async function clickCheck(e, postId, approveButton, checkButton)
{
    const button = e.currentTarget;
    button.setAttribute("disabled", "disabled");
    button.innerText = "oke wait";

    try {
        const response = await fetch(new URL(`/posts/${postId}.json`, document.URL));
        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const post = await response.json();
        const arttag = post.tag_string_artist;

        if (!arttag) {
            unsafeWindow.Danbooru.error("No artist tag!");
            return;
        }

        const params = new URLSearchParams({ tags: arttag });
        const artistResponse = await fetch(new URL(`/posts.json?${params}`, document.URL));
        if (!artistResponse.ok) throw new Error(`HTTP ${artistResponse.status}`);

        const posts = await artistResponse.json();
        checkPost(posts, approveButton, checkButton);
    } catch (error) {
        handleError(error);
    } finally {
        resetButton(button);
    }
}

function addCheckButton(container, postId)
{
    const button = document.createElement("a");
    button.classList.add("button-primary", "button-xs");
    button.innerText = "Check";
    button.addEventListener("click", e => clickCheck(e, postId, container.children[0], button));
    container.appendChild(button);
}

function aiCheckButtonQueue()
{
    iterate(p => {
        const d = p.querySelector("div.flex-col div.gap-1");
        addCheckButton(d, p.dataset.id);
    });
}

function aiCheckButtonPost()
{
    const container = document.querySelector(".post-notice div.gap-1");
    if (container) {
        addCheckButton(container, document.body.dataset.postId);
    }
}

//////////////////////////////////////////////////
// more tags highlight
//////////////////////////////////////////////////

// highlight in red
const WARN_TAGS = [
    "third-party_source", "cropped", "pixel-perfect_duplicate", "self-upload", "koikatsu_(medium)", "lowres", "bad_link"
];

// blue
const OK_TAGS = [
    "official_art", "game_asset", "self-datamine", "commissioner_upload", "second-party_source", "scan", "self-scan"
];

function humanizeTagName(tag)
{
    const tagSplit = tag.split("_");
    let parts = [];
    tagSplit.forEach(s => {
        parts.push(s.charAt(0).toUpperCase() + s.slice(1));
    });
    return parts.join(" ");
}

function createTagElement(tag)
{
    return WARN_TAGS.includes(tag) ? createQueueBadge("bg:error-color", tag) : createQueueBadge("bg:primary-color", tag);
}

function getHighlightedTags(p)
{
    const tagString = p.dataset.tags;
    const tags = tagString.split(" ");
    let h = [];
    tags.forEach(tag => {
        if (WARN_TAGS.includes(tag) || OK_TAGS.includes(tag)) {
            h.push(tag);
        }
    });
    return h;
}

function moreTagsHighlight()
{
    iterate(p => {
        const d = getBadgeContainer(p);
        const highlightedTags = getHighlightedTags(p);
        highlightedTags.forEach(tag => {
            d.appendChild(createTagElement(tag));
            d.appendChild(document.createTextNode(" "));
        });
    });
}

function totalCount()
{
    const badge = document.createElement("span");
    const h1 = document.querySelector("#top-content h1");

    const pendingPosts = Number.parseInt(document.querySelector("#sidebar > ul:nth-child(6) > li:nth-child(1) > span:nth-child(2)").innerText);
    const flaggedPosts = Number.parseInt(document.querySelector("#sidebar > ul:nth-child(6) > li:nth-child(2) > span:nth-child(2)").innerText);
    const appealedPosts = Number.parseInt(document.querySelector("#sidebar > ul:nth-child(6) > li:nth-child(3) > span:nth-child(2)").innerText);

    badge.classList.add("badge-blue");
    badge.innerText = pendingPosts + flaggedPosts + appealedPosts;
    h1.appendChild(document.createTextNode(" "));
    h1.appendChild(badge);
}

//////////////////////////////////////////////////
// q search shortcut
//////////////////////////////////////////////////

function searchShortcut()
{
    document.querySelector("#search_tags").dataset.shortcut = "q";
    unsafeWindow.Danbooru.Shortcuts.initialize();
}

//////////////////////////////////////////////////
// m queue shortcut
//////////////////////////////////////////////////

function modqueueShortcut()
{
    document.querySelector("#subnav-modqueue").dataset.shortcut = "m";
    unsafeWindow.Danbooru.Shortcuts.initialize();
}

//////////////////////////////////////////////////
// move the search box to the top of the queu on phone
//////////////////////////////////////////////////
function mobileSearchMove()
{
    if (window.matchMedia("(max-width: 768px)").matches) {
        // move search bar
        const topContent = document.querySelector("#top-content");
        topContent.appendChild(document.querySelector("#sidebar h2"));
        topContent.appendChild(document.querySelector(".search-form"));

        // move the rest of the sidebar into an expand block

        const expandContainer = document.createElement("div");
        expandContainer.classList.add("prose");
        const expand = document.createElement("details");
        const summary = document.createElement("summary");
        summary.innerText = "Sidebar";
        expand.appendChild(summary);
        expand.appendChild(document.querySelector("#sidebar"));
        expandContainer.appendChild(expand);
        topContent.appendChild(expandContainer);
    }
}

//////////////////////////////////////////////////
// ai resolution warning
//////////////////////////////////////////////////

// for each [A, B] checks AxB and BxA
const RESOLUTIONS = [
    [832, 1216],
    [896, 1152],
    [768, 1344],
    [640, 1536]
];

const RESOLUTION_REGEX = /.*, (\d+)x(\d+)/;
function resolutionMatches(p)
{
    const assetLink = p.querySelector(".gap-2 > div > a:nth-child(2)");
    const matches = assetLink.innerText.match(RESOLUTION_REGEX);
    if (!matches) {
        return false;
    }
    const width = matches[1];
    const height = matches[2];
    for (const resolution of RESOLUTIONS) {
        if ((width == resolution[0] && height == resolution[1]) || (width == resolution[1] && height == resolution[0])) {
            return true;
        }
    }
    return false;
}

function resolutionWarning()
{
    iterate(p => {
        if (resolutionMatches(p)) {
            const d = getBadgeContainer(p);
            d.appendChild(createQueueBadge("bg:error-color", "sus_resolution"));
            d.appendChild(document.createTextNode(" "));
        }
    });
}

//////////////////////////////////////////////////
// toggle list/grid queue
//////////////////////////////////////////////////

function viewToggleModify()
{
    document.querySelector("#subnav-modqueue").href = "/modqueue?mode=" + getViewMode();
}

function viewToggleChange(ev)
{
    localStorage.setItem("mqu_view", ev.target.value);
}

function viewToggleShow()
{
    const sidebar = document.querySelector("#sidebar");

    const container = document.createElement("div");
    container.classList.add("card", "p-2");
    container.appendChild(document.createTextNode("Default mode: "));

    const select = document.createElement("select");
    select.add(new Option("List", "list"));
    select.add(new Option("Grid", "gallery"));
    select.value = getViewMode();
    select.addEventListener("change", viewToggleChange);
    container.appendChild(select);

    sidebar.appendChild(container);
}

//////////////////////////////////////////////////
// highlight non-web source unless
//////////////////////////////////////////////////

const NON_WEB_SOURCE_ALLOWED = ["commissioner_upload", "self-upload", "game_asset", "self-scan"];

function nwsHighlight()
{
    iterate(p => {
        const d = getBadgeContainer(p);
        const tagString = p.dataset.tags;
        const tags = tagString.split(" ");
        if (tags.includes("non-web_source")) {
            let highlight = true;
            NON_WEB_SOURCE_ALLOWED.forEach(tag => {
                if (tags.includes(tag)) {
                    highlight = false;
                }
            });

            if (highlight) {
                d.appendChild(createQueueBadge("bg:error-color", "non-web_source"));
            }
        }
    });
}

//////////////////////////////////////////////////
// highlihght pinterest source
//////////////////////////////////////////////////

function pinterestHighlight()
{
    iterate(p => {
        const d = getBadgeContainer(p);
        const source = p.querySelector('.flex-wrap.gap-2').querySelector("div").querySelector("a").href;
        const hostname = new URL(source).hostname;
        if (hostname == "www.pinterest.com") {
            d.appendChild(createQueueBadge("bg:error-color", "pinterest_source"));
        }
    });
}

//////////////////////////////////////////////////
// main
//////////////////////////////////////////////////

(function()
 {
    'use strict';

    if (isPostsPage()) {
        safeQueueLink();
        modqueueShortcut();
        viewToggleModify();
        aiCheckButtonPost();
    } else {
        totalCount();
        aiCheckButtonQueue();
        moreTagsHighlight();
        nwsHighlight();
        pinterestHighlight();
        searchShortcut();
        mobileSearchMove();
        resolutionWarning();
        viewToggleShow();
    }
})();
