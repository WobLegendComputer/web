let topZ = 20;
let inThisPC = true;
let currentPath = '';
let currentFile = 'note.txt';
let selectedItems = [];
let lastClickedIndex = -1;
let clipboard = null;
let cmdHistory = [];
let historyIndex = -1;

let activeVideoUrl = '';
let currentPlaylist = [];
let currentPlaylistIndex = -1;
let recycleItems = [];

const MOVIE_FOLDERS = [
  "Pokemon Seizon 1-25",
  "Alvin en de Chipmunks Trilogy DVDrip NL Gesproken",
  "Crayon Shin-chan - Dutch dub [ATTKC]",
  "Yu-Gi-Oh! Complete + Capsule Monsters + Movie",
  "Kruimeltje 1 & 2",
  "Lucky Luke - NL",
  "Hoe yem je een draak",
  "Kung Fu Panda 2 -4",
  "Tom en jerry",
  "Platvoet en zijn Vrienden",
  "Verschrikkelijke",
  "Dragonball Z, GT, Super, +Extra Movies",
  "Tekenfilpjes",
  "3 Ninjas",
  "Foeksia de Miniheks (2010) Nederlands Gesproken",
  "billie turf collectie 3 Films nl.Gesproken",
  "Nils Holgersson [de_digibeet] (52)",
  "Pietje Bell 1 & 2",
  "Pokemon Movie Collectie",
  "Kuifje",
  "Kleine Nemo - Avonturen in Dromenland",
  "Harry Potter Collection",
  "The Little Mermaid",
  "Lilo & Stitch De Serie",
  "Jim Button En De Stad Van De Draken",
  "De Grote Vriendelijke Reus",
  "Alfred Jodocus Kwak 1 - 52",
  "De Kronieken van Narnia",
  "[TV] Dommel TV Serie",
  "Rescue Rangers",
  "Wickie en de Schat van de Goden (2011)",
  "DE_PIRATEN_VAN_HIERNAAST_2020_",
  "Abeltje.1998",
  "Beestenboel.2024.1080P.Web-Dl.Dd2.0.NI.Gesproken",
  "Beestenboel Aan Boord (2024)",
  "Thelma.De.Eenhoorn.2024",
  "Klaras.Gekke.Treinavontuur.(2024)",
  "Woody Woodpecker.Goes.To.Camp.2024",
  "De.Casagrandes.De.Film.2024",
  "If.2024",
  "Don & Dj Vrienden Voor Het Leven (2023)",
  "The.Tiger's.Apprentice.(2024)",
  "Gewoon.Super.2022",
  "Pieter Konijn",
  "The Garfield Movie (2024)",
  "De Notenkraak 2 (2020)",
  "The Super Mario Bros Movie (2023)",
  "The Prince Of Egypt",
  "Dik.Trom.2010",
  "Mees Kees op Kamp (2013)",
  "Free Willy (2010)",
  "Wickie de Viking (2009)",
  "Kruistocht.In.Spijkerbroek.2006",
  "DE CLUB VAN LELIJKE KINDEREN (2019)",
  "de schippers van de kameleon",
  "Code M"
];
const FAKE_FS = {
  "": {
    type: "dir",
    children: {
      "movies": { type: "dir", children: {} },
      "note.txt": { type: "file", content: "Welcome to Windows 11 Web Simulator!" }
    }
  }
};

MOVIE_FOLDERS.forEach(name => {
  FAKE_FS[""].children["movies"].children[name] = { type: "dir", children: {} };
});

if (typeof SAVED_FAKE_FS !== 'undefined') {
  if (SAVED_FAKE_FS[""] && SAVED_FAKE_FS[""].children && SAVED_FAKE_FS[""].children["movies"]) {
    FAKE_FS[""].children["movies"] = SAVED_FAKE_FS[""].children["movies"];
  } else if (SAVED_FAKE_FS.type === "dir" && SAVED_FAKE_FS.children) {
    FAKE_FS[""].children["movies"] = SAVED_FAKE_FS;
  }
}

function getFakeNode(relPath) {
  let node = FAKE_FS[""];
  if (!relPath) return node;
  for (const part of relPath.split("/")) {
    if (!node || !node.children || !node.children[part]) return null;
    node = node.children[part];
  }
  return node;
}
function parseTxtIntoFolder(rawText, targetRelPath = 'movies') {
  const rootFolder = getFakeNode(targetRelPath);
  if (!rootFolder || rootFolder.type !== 'dir') return;

  let activeSubfolder = null;
  let pendingFileName = null;

  rawText.split(/\r?\n/).forEach(rawLine => {
    const line = rawLine.trim();
    if (!line) return;

    const folderMatch = line.match(/^===\s*(.+?)\s*===$/);
    if (folderMatch) {
      const folderPathParts = folderMatch[1].split('/').map(p => p.trim()).filter(Boolean);
      let currentDir = rootFolder;
      for (const part of folderPathParts) {
        if (!currentDir.children[part]) {
          currentDir.children[part] = { type: "dir", children: {} };
        }
        currentDir = currentDir.children[part];
      }
      activeSubfolder = currentDir;
      pendingFileName = null;
      return;
    }

    const destination = activeSubfolder || rootFolder;

    const inlineUrlMatch = line.match(/^(.*?)\s+(https?:\/\/\S+)$/);
    if (inlineUrlMatch && inlineUrlMatch[1]) {
      const title = inlineUrlMatch[1].replace(/[-:|]+$/, "").trim();
      const url = inlineUrlMatch[2].trim();
      destination.children[title] = {
        type: "file",
        url: url,
        content: `Title: ${title}\nStream URL: ${url}`
      };
      pendingFileName = null;
      return;
    }

    if (line.startsWith("http://") || line.startsWith("https://")) {
      if (pendingFileName) {
        destination.children[pendingFileName] = {
          type: "file",
          url: line,
          content: `Title: ${pendingFileName}\nStream URL: ${line}`
        };
        pendingFileName = null;
      }
      return;
    }

    pendingFileName = line;
  });
}

function restoreAllImportedTxt() {
  if (typeof SAVED_FAKE_FS !== 'undefined') return;
  try {
    const savedBatches = JSON.parse(localStorage.getItem('win11_imported_batches') || '[]');
    savedBatches.forEach(batch => {
      parseTxtIntoFolder(batch.content, batch.targetPath);
    });
  } catch (e) {
    console.error('Could not restore saved .txt batches:', e);
  }
}
restoreAllImportedTxt();

async function importMultipleTxtFiles(event) {
  const files = Array.from(event.target.files);
  if (files.length === 0) return;

  let savedBatches = [];
  try {
    savedBatches = JSON.parse(localStorage.getItem('win11_imported_batches') || '[]');
  } catch {}

  let lastTargetPath = (!inThisPC && currentPath.startsWith('movies')) ? currentPath : 'movies';

  for (const file of files) {
    const text = await file.text();
    const baseName = file.name.replace(/\.txt$/i, '').trim();
    const moviesRoot = getFakeNode('movies');

    let targetPath = lastTargetPath;
    if (moviesRoot && moviesRoot.children[baseName]) {
      targetPath = `movies/${baseName}`;
    }

    parseTxtIntoFolder(text, targetPath);
    savedBatches.push({ targetPath, content: text });
    lastTargetPath = targetPath;
  }

  try {
    localStorage.setItem('win11_imported_batches', JSON.stringify(savedBatches));
  } catch {}

  event.target.value = '';
  openApp('explorer');
  loadFiles(lastTargetPath);
}

function exportPermanentDatabase() {
  const moviesOnly = FAKE_FS[""].children["movies"];
  const jsContent = `const SAVED_FAKE_FS = ${JSON.stringify(moviesOnly, null, 2)};\n`;
  const blob = new Blob([jsContent], { type: 'application/javascript' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'movies_db.js';
  link.click();
  URL.revokeObjectURL(link.href);
}
function toggleStart() {
  const menu = document.getElementById('start-menu');
  if (menu) menu.style.display = menu.style.display === 'flex' ? 'none' : 'flex';
}

function openApp(id) {
  const win = document.getElementById('win-' + id);
  const tbIcon = document.getElementById('tb-' + id);
  if (!win) return;
  win.style.display = 'flex';
  win.style.zIndex = ++topZ;
  if (tbIcon) tbIcon.classList.add('running');
  if (id === 'about') updateSystemInfo();
}

function minimizeApp(id) {
  const win = document.getElementById('win-' + id);
  if (win) win.style.display = 'none';
}

function maximizeApp(id) {
  const win = document.getElementById('win-' + id);
  if (!win) return;
  win.classList.toggle('maximized');
  win.classList.remove('snapped');
  win.style.zIndex = ++topZ;
}

function closeApp(id) {
  const win = document.getElementById('win-' + id);
  const tbIcon = document.getElementById('tb-' + id);
  if (!win) return;
  win.style.display = 'none';
  win.classList.remove('maximized', 'snapped');
  if (tbIcon) tbIcon.classList.remove('running');
}

function toggleApp(id) {
  const win = document.getElementById('win-' + id);
  if (!win) return;
  if (win.style.display === 'flex') minimizeApp(id);
  else openApp(id);
}

const browserHistory = {
  chrome: { stack: ['https://duckduckgo.com'], index: 0 },
  edge: { stack: ['https://wikipedia.org'], index: 0 }
};

function openBrowser(browser) { openApp(browser); }
function toggleBrowser(browser) { toggleApp(browser); }

function navigateBrowser(browser, rawInput, pushHistory = true) {
  let query = rawInput.trim();
  if (!query) return;

  let finalUrl = query;
  const looksLikeUrl = /^(https?:\/\/|localhost|\d+\.\d+\.\d+\.\d+|[\w-]+\.[a-z]{2,})/i.test(query) && !query.includes(' ');

  if (looksLikeUrl) {
    if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
      finalUrl = 'https://' + finalUrl;
    }
  } else {
    finalUrl = `https://duckduckgo.com{encodeURIComponent(query)}`;
  }

  const urlInput = document.getElementById('url-' + browser);
  const frame = document.getElementById('frame-' + browser);
  if (urlInput) urlInput.value = finalUrl;
  if (frame) frame.src = finalUrl;

  if (pushHistory && browserHistory[browser]) {
    const hist = browserHistory[browser];
    hist.stack = hist.stack.slice(0, hist.index + 1);
    hist.stack.push(finalUrl);
    hist.index = hist.stack.length - 1;
  }
}

function browserBack(browser) {
  const hist = browserHistory[browser];
  if (!hist || hist.index <= 0) return;
  hist.index--;
  navigateBrowser(browser, hist.stack[hist.index], false);
}

function browserForward(browser) {
  const hist = browserHistory[browser];
  if (!hist || hist.index >= hist.stack.length - 1) return;
  hist.index++;
  navigateBrowser(browser, hist.stack[hist.index], false);
}

function reloadBrowser(browser) {
  const frame = document.getElementById('frame-' + browser);
  if (frame) frame.src = frame.src;
}

function openRealBrowserTab(browser) {
  const urlEl = document.getElementById('url-' + browser);
  if (urlEl && urlEl.value) window.open(urlEl.value, '_blank');
}
function openTerminal() {
  openApp('terminal');
  updateTerminalPrompt();
  const inp = document.getElementById('term-input');
  if (inp) inp.focus();
}

function toggleTerminal() {
  const win = document.getElementById('win-terminal');
  if (win && win.style.display === 'flex') minimizeApp('terminal');
  else openTerminal();
}

function updateTerminalPrompt() {
  const sub = currentPath ? currentPath.replace(/\//g, '\\') : '';
  const pr = document.getElementById('term-prompt');
  if (pr) pr.textContent = `PS C:\\${sub}>`;
}

function openExplorerRoot() {
  openApp('explorer');
  showThisPC();
}

function openDesktopFolder(folderName) {
  openApp('explorer');
  loadFiles(folderName);
}

function toggleExplorer() {
  const win = document.getElementById('win-explorer');
  if (win && win.style.display === 'flex') {
    minimizeApp('explorer');
  } else {
    openApp('explorer');
    if (inThisPC) showThisPC();
    else loadFiles(currentPath);
  }
}

function refreshExplorer() {
  const searchInput = document.getElementById('explorer-search');
  if (searchInput && searchInput.value.trim()) {
    filterExplorer(searchInput.value);
    return;
  }
  if (inThisPC) showThisPC();
  else loadFiles(currentPath);
}

function showThisPC() {
  inThisPC = true;
  currentPath = '';
  clearSelection();
  document.getElementById('btn-back').disabled = true;
  document.getElementById('explorer-actions').style.opacity = '0.45';
  document.getElementById('explorer-actions').style.pointerEvents = 'none';

  const searchInput = document.getElementById('explorer-search');
  if (searchInput) {
    searchInput.value = '';
    searchInput.disabled = false;
    searchInput.placeholder = '🔍 Search all movies & folders...';
  }

  const addrBar = document.getElementById('address-bar');
  addrBar.innerHTML = `<span class="crumb-segment" onclick="showThisPC()">💻 This PC</span>`;

  const container = document.getElementById('explorer-content');
  container.innerHTML = `
    <div class="this-pc-grid">
      <div class="this-pc-section-title">Devices and drives (1)</div>
      <div class="drive-card" ondblclick="loadFiles('')">
        <div class="drive-icon">💽</div>
        <div class="drive-info">
          <div class="drive-name">Local Disk (C:)</div>
          <div class="drive-bar-bg"><div class="drive-bar-fill"></div></div>
          <div class="drive-space">158 GB free of 256 GB</div>
        </div>
      </div>
    </div>
  `;
}

function attachCrumbDropTarget(element, targetFolderPath) {
  element.addEventListener('dragover', e => {
    e.preventDefault();
    element.classList.add('drop-target');
  });
  element.addEventListener('dragleave', () => {
    element.classList.remove('drop-target');
  });
  element.addEventListener('drop', e => {
    e.preventDefault();
    element.classList.remove('drop-target');
    const draggedPath = e.dataTransfer.getData('text/plain');
    moveNode(draggedPath, targetFolderPath);
  });
}

function renderBreadcrumbs(relPath) {
  const addrBar = document.getElementById('address-bar');
  addrBar.innerHTML = '';

  const pcCrumb = document.createElement('span');
  pcCrumb.className = 'crumb-segment';
  pcCrumb.textContent = '💻 This PC';
  pcCrumb.onclick = () => showThisPC();
  addrBar.appendChild(pcCrumb);

  const sep1 = document.createElement('span');
  sep1.className = 'crumb-sep';
  sep1.textContent = '›';
  addrBar.appendChild(sep1);

  const cDriveCrumb = document.createElement('span');
  cDriveCrumb.className = 'crumb-segment';
  cDriveCrumb.textContent = '💽 Local Disk (C:)';
  cDriveCrumb.onclick = () => loadFiles('');
  attachCrumbDropTarget(cDriveCrumb, '');
  addrBar.appendChild(cDriveCrumb);

  if (!relPath) return;

  const parts = relPath.split('/');
  let accumulatedPath = '';

  parts.forEach(part => {
    const sep = document.createElement('span');
    sep.className = 'crumb-sep';
    sep.textContent = '›';
    addrBar.appendChild(sep);

    accumulatedPath = accumulatedPath ? `${accumulatedPath}/${part}` : part;
    const targetPath = accumulatedPath;

    const crumb = document.createElement('span');
    crumb.className = 'crumb-segment';
    crumb.textContent = part;
    crumb.onclick = () => loadFiles(targetPath);
    attachCrumbDropTarget(crumb, targetPath);
    addrBar.appendChild(crumb);
  });
}
function updateSelectionUI() {
  const count = selectedItems.length;
  const btnCut = document.getElementById('btn-cut');
  const btnCopy = document.getElementById('btn-copy');
  const btnPaste = document.getElementById('btn-paste');
  const btnRename = document.getElementById('btn-rename');
  const btnDelete = document.getElementById('btn-delete');

  if (btnCut) btnCut.disabled = count === 0;
  if (btnCopy) btnCopy.disabled = count === 0;
  if (btnPaste) btnPaste.disabled = !clipboard || clipboard.items.length === 0;
  if (btnRename) btnRename.disabled = count !== 1;
  if (btnDelete) btnDelete.disabled = count === 0;
}

function clearSelection(e) {
  if (e && (e.target.closest('tr') || e.target.closest('th'))) return;
  selectedItems = [];
  lastClickedIndex = -1;
  document.querySelectorAll('#file-list tr').forEach(r => {
    r.classList.remove('selected');
    const cb = r.querySelector('.file-checkbox');
    if (cb) cb.checked = false;
  });
  const masterCb = document.getElementById('cb-select-all');
  if (masterCb) masterCb.checked = false;
  updateSelectionUI();
}

function selectAllItems() {
  if (inThisPC) return;
  const rows = document.querySelectorAll('#file-list tr[data-path]');
  selectedItems = [];
  rows.forEach(tr => {
    tr.classList.add('selected');
    const cb = tr.querySelector('.file-checkbox');
    if (cb) cb.checked = true;
    selectedItems.push({
      name: tr.dataset.name,
      path: tr.dataset.path,
      isDir: tr.dataset.isdir === 'true'
    });
  });
  const masterCb = document.getElementById('cb-select-all');
  if (masterCb) masterCb.checked = rows.length > 0;
  updateSelectionUI();
}

function searchRecursive(dirNode, basePath, query, results = []) {
  if (!dirNode || !dirNode.children) return results;

  for (const [name, node] of Object.entries(dirNode.children)) {
    const fullPath = basePath ? `${basePath}/${name}` : name;

    if (name.toLowerCase().includes(query)) {
      results.push({
        name,
        path: fullPath,
        parentPath: basePath || 'Local Disk (C:)',
        isDir: node.type === 'dir',
        url: node.url || null,
        size: node.type === 'file' ? (node.content || '').length : 0
      });
    }

    if (node.type === 'dir') {
      searchRecursive(node, fullPath, query, results);
    }
  }
  return results;
}

function filterExplorer(query) {
  const q = query.trim().toLowerCase();

  if (!q) {
    if (inThisPC) showThisPC();
    else loadFiles(currentPath);
    return;
  }

  const searchRootPath = inThisPC ? '' : currentPath;
  const rootNode = getFakeNode(searchRootPath);
  const matches = searchRecursive(rootNode, searchRootPath, q);

  matches.sort((a, b) => (b.isDir - a.isDir) || a.name.localeCompare(b.name, undefined, { numeric: true }));

  const container = document.getElementById('explorer-content');
  container.innerHTML = `
    <table class="file-table">
      <thead>
        <tr>
          <th>Search Results (${matches.length})</th>
          <th>Location</th>
          <th>Type</th>
        </tr>
      </thead>
      <tbody id="file-list"></tbody>
    </table>
  `;

  const tbody = document.getElementById('file-list');

  if (matches.length === 0) {
    tbody.innerHTML = `<tr><td colspan="3" style="color:#6b7280; text-align:center; padding:16px;">No matching movies, episodes, or folders found.</td></tr>`;
    return;
  }

  matches.forEach(item => {
    const tr = document.createElement('tr');
    const isVideo = Boolean(item.url) || item.name.toLowerCase().endsWith('.mp4');
    const icon = item.isDir ? '📁' : (isVideo ? '🎬' : '📄');
    const type = item.isDir ? 'File folder' : (item.url ? 'Movie Link' : 'Text Document');
    const badge = item.url ? `<span class="movie-link-badge">Play</span>` : '';
    const displayLocation = `C:\\${item.parentPath.replace(/\//g, '\\')}`;

    tr.innerHTML = `
      <td>${icon} ${item.name}${badge}</td>
      <td style="font-size:11px; color:#6b7280;">${displayLocation}</td>
      <td>${type}</td>
    `;

    tr.ondblclick = () => {
      document.getElementById('explorer-search').value = '';
      if (item.isDir) loadFiles(item.path);
      else openFileInNotepad(item.path);
    };

    tbody.appendChild(tr);
  });
}
function loadFiles(relPath = '') {
  const dirNode = getFakeNode(relPath);
  if (!dirNode || dirNode.type !== 'dir') {
    showThisPC();
    return;
  }

  inThisPC = false;
  currentPath = relPath;
  selectedItems = [];
  lastClickedIndex = -1;

  document.getElementById('explorer-actions').style.opacity = '1';
  document.getElementById('explorer-actions').style.pointerEvents = 'auto';
  document.getElementById('btn-back').disabled = false;

  const searchInput = document.getElementById('explorer-search');
  if (searchInput) {
    searchInput.disabled = false;
    searchInput.value = '';
    searchInput.placeholder = '🔍 Search folder & subfolders...';
  }

  renderBreadcrumbs(currentPath);
  updateTerminalPrompt();

  const container = document.getElementById('explorer-content');
  container.innerHTML = `
    <table class="file-table">
      <thead>
        <tr>
          <th style="width:32px;"><input type="checkbox" class="file-checkbox" id="cb-select-all" title="Select All (Ctrl+A)" /></th>
          <th>Name</th>
          <th>Type</th>
          <th>Size</th>
        </tr>
      </thead>
      <tbody id="file-list"></tbody>
    </table>
  `;

  document.getElementById('cb-select-all').addEventListener('change', e => {
    if (e.target.checked) selectAllItems();
    else clearSelection();
  });

  const tbody = document.getElementById('file-list');

  let entries = Object.entries(dirNode.children).map(([name, node]) => ({
    name,
    isDir: node.type === 'dir',
    url: node.url || null,
    size: node.type === 'file' ? (node.content || '').length : 0
  }));

  entries.sort((a, b) => (b.isDir - a.isDir) || a.name.localeCompare(b.name, undefined, { numeric: true }));

  if (entries.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="color:#6b7280; text-align:center; padding:16px;">This folder is empty.</td></tr>`;
    updateSelectionUI();
    return;
  }

  entries.forEach((file, index) => {
    const tr = document.createElement('tr');
    const isVideo = Boolean(file.url) || file.name.toLowerCase().endsWith('.mp4');
    const icon = file.isDir ? '📁' : (isVideo ? '🎬' : '📄');
    const type = file.isDir ? 'File folder' : (file.url ? 'Movie Link (.url)' : 'Text Document');
    const size = file.isDir ? '' : `${Math.max(1, Math.ceil(file.size / 1024))} KB`;
    const badge = file.url ? `<span class="movie-link-badge">Play</span>` : '';
    const nextPath = currentPath ? `${currentPath}/${file.name}` : file.name;

    tr.dataset.name = file.name;
    tr.dataset.path = nextPath;
    tr.dataset.isdir = file.isDir;

    tr.innerHTML = `
      <td><input type="checkbox" class="file-checkbox" /></td>
      <td>${icon} ${file.name}${badge}</td>
      <td>${type}</td>
      <td>${size}</td>
    `;

    if (clipboard && clipboard.mode === 'cut' && clipboard.items.some(i => i.path === nextPath)) {
      tr.classList.add('cut-item');
    }

    const cb = tr.querySelector('.file-checkbox');

    function toggleRowSelection(forceState) {
      const existsIdx = selectedItems.findIndex(i => i.path === nextPath);
      const shouldSelect = forceState !== undefined ? forceState : (existsIdx === -1);
      if (shouldSelect && existsIdx === -1) {
        selectedItems.push({ name: file.name, path: nextPath, isDir: file.isDir });
        tr.classList.add('selected');
        cb.checked = true;
      } else if (!shouldSelect && existsIdx !== -1) {
        selectedItems.splice(existsIdx, 1);
        tr.classList.remove('selected');
        cb.checked = false;
      }
      updateSelectionUI();
    }

    function selectRange(fromIdx, toIdx) {
      clearSelection();
      const start = Math.min(fromIdx, toIdx);
      const end = Math.max(fromIdx, toIdx);
      const allRows = document.querySelectorAll('#file-list tr[data-path]');
      for (let i = start; i <= end; i++) {
        const r = allRows[i];
        selectedItems.push({
          name: r.dataset.name,
          path: r.dataset.path,
          isDir: r.dataset.isdir === 'true'
        });
        r.classList.add('selected');
        r.querySelector('.file-checkbox').checked = true;
      }
      updateSelectionUI();
    }

    cb.addEventListener('click', e => {
      e.stopPropagation();
      if (e.shiftKey && lastClickedIndex !== -1) {
        selectRange(lastClickedIndex, index);
      } else {
        toggleRowSelection(cb.checked);
        lastClickedIndex = index;
      }
    });

    tr.onclick = e => {
      if (e.detail === 2) {
        if (file.isDir) loadFiles(nextPath);
        else openFileInNotepad(nextPath);
        return;
      }

      if (e.shiftKey && lastClickedIndex !== -1) {
        selectRange(lastClickedIndex, index);
      } else if (e.ctrlKey || e.metaKey) {
        toggleRowSelection();
        lastClickedIndex = index;
      } else {
        clearSelection();
        toggleRowSelection(true);
        lastClickedIndex = index;
      }
    };

    tr.addEventListener('contextmenu', e => {
      e.preventDefault();
      e.stopPropagation();
      if (!selectedItems.some(i => i.path === nextPath)) {
        clearSelection();
        toggleRowSelection(true);
      }
      showContextMenu(e.clientX, e.clientY, true);
    });

    tr.draggable = true;
    tr.addEventListener('dragstart', e => {
      e.dataTransfer.setData('text/plain', nextPath);
      e.dataTransfer.effectAllowed = 'move';
    });

    if (file.isDir) {
      tr.addEventListener('dragover', e => {
        e.preventDefault();
        tr.classList.add('drop-target');
      });
      tr.addEventListener('dragleave', () => {
        tr.classList.remove('drop-target');
      });
      tr.addEventListener('drop', e => {
        e.preventDefault();
        tr.classList.remove('drop-target');
        const draggedPath = e.dataTransfer.getData('text/plain');
        moveNode(draggedPath, nextPath);
      });
    }

    tbody.appendChild(tr);
  });

  updateSelectionUI();
}
function goBack() {
  if (inThisPC) return;
  if (currentPath === '') {
    showThisPC();
    return;
  }
  const parts = currentPath.split('/');
  parts.pop();
  loadFiles(parts.join('/'));
}

function moveNode(sourceRelPath, destFolderRelPath) {
  if (!sourceRelPath || sourceRelPath === destFolderRelPath) return;

  if (destFolderRelPath.startsWith(sourceRelPath + '/')) {
    alert('Cannot move a folder into itself.');
    return;
  }

  const sourceParts = sourceRelPath.split('/');
  const itemName = sourceParts.pop();
  const sourceParentPath = sourceParts.join('/');

  if (sourceParentPath === destFolderRelPath) return;

  const sourceParent = getFakeNode(sourceParentPath);
  const destFolder = getFakeNode(destFolderRelPath);

  if (!sourceParent || !destFolder || destFolder.type !== 'dir') return;

  if (destFolder.children[itemName]) {
    alert(`An item named "${itemName}" already exists in the destination folder.`);
    return;
  }

  destFolder.children[itemName] = sourceParent.children[itemName];
  delete sourceParent.children[itemName];
  loadFiles(currentPath);
}

function createNewItem(isDir) {
  if (inThisPC) return;
  const label = isDir ? 'folder' : 'file';
  const defaultName = isDir ? 'New Folder' : 'newfile.txt';
  const name = prompt(`Enter new ${label} name:`, defaultName);
  if (!name || !name.trim()) return;

  const cleanName = name.trim();
  const dirNode = getFakeNode(currentPath);
  if (!dirNode || dirNode.children[cleanName]) {
    alert(`A ${label} named "${cleanName}" already exists here.`);
    return;
  }

  dirNode.children[cleanName] = isDir
    ? { type: 'dir', children: {} }
    : { type: 'file', content: '' };

  loadFiles(currentPath);
}

function createMovieLink() {
  if (inThisPC) return;
  const title = prompt('Enter Movie / Episode title:', 'Watch Movie.mp4');
  if (!title || !title.trim()) return;

  const url = prompt('Enter Movie URL:', 'https://');
  if (!url || !url.trim()) return;

  const cleanTitle = title.trim();
  const cleanUrl = url.trim().startsWith('http') ? url.trim() : 'https://' + url.trim();
  const dirNode = getFakeNode(currentPath);

  dirNode.children[cleanTitle] = {
    type: 'file',
    url: cleanUrl,
    content: `Title: ${cleanTitle}\nURL: ${cleanUrl}`
  };

  loadFiles(currentPath);
}

function clipboardAction(mode) {
  if (selectedItems.length === 0 || inThisPC) return;
  clipboard = {
    mode: mode,
    items: selectedItems.map(item => ({ path: item.path, name: item.name }))
  };
  updateSelectionUI();
  loadFiles(currentPath);
}

function pasteClipboard() {
  if (!clipboard || clipboard.items.length === 0 || inThisPC) return;

  const destFolder = getFakeNode(currentPath);
  if (!destFolder || destFolder.type !== 'dir') return;

  clipboard.items.forEach(clipItem => {
    const sourceNode = getFakeNode(clipItem.path);
    if (!sourceNode) return;

    if (currentPath === clipItem.path || currentPath.startsWith(clipItem.path + '/')) {
      return;
    }

    let targetName = clipItem.name;
    let counter = 1;
    while (destFolder.children[targetName]) {
      const dotIndex = clipItem.name.lastIndexOf('.');
      if (sourceNode.type === 'file' && dotIndex > 0) {
        const base = clipItem.name.slice(0, dotIndex);
        const ext = clipItem.name.slice(dotIndex);
        targetName = `${base} - Copy${counter > 1 ? ' (' + counter + ')' : ''}${ext}`;
      } else {
        targetName = `${clipItem.name} - Copy${counter > 1 ? ' (' + counter + ')' : ''}`;
      }
      counter++;
    }

    if (clipboard.mode === 'copy') {
      destFolder.children[targetName] = JSON.parse(JSON.stringify(sourceNode));
    } else if (clipboard.mode === 'cut') {
      const sourceParts = clipItem.path.split('/');
      const origName = sourceParts.pop();
      const sourceParent = getFakeNode(sourceParts.join('/'));

      destFolder.children[targetName] = sourceNode;
      if (sourceParent) {
        delete sourceParent.children[origName];
      }
    }
  });

  if (clipboard.mode === 'cut') {
    clipboard = null;
  }

  loadFiles(currentPath);
}

function renameSelected() {
  if (selectedItems.length !== 1 || inThisPC) return;
  const item = selectedItems[0];
  const newName = prompt(`Rename "${item.name}" to:`, item.name);
  if (!newName || !newName.trim() || newName.trim() === item.name) return;

  const cleanNew = newName.trim();
  const dirNode = getFakeNode(currentPath);
  if (dirNode.children[cleanNew]) {
    alert(`An item named "${cleanNew}" already exists.`);
    return;
  }

  dirNode.children[cleanNew] = dirNode.children[item.name];
  delete dirNode.children[item.name];
  loadFiles(currentPath);
}

function deleteSelected() {
  if (selectedItems.length === 0 || inThisPC) return;
  const msg = selectedItems.length === 1
    ? `Move "${selectedItems[0].name}" to the Recycle Bin?`
    : `Move these ${selectedItems.length} selected items to the Recycle Bin?`;

  if (!confirm(msg)) return;

  const dirNode = getFakeNode(currentPath);
  selectedItems.forEach(item => {
    recycleItems.push({
      name: item.name,
      originPath: currentPath,
      node: dirNode.children[item.name]
    });
    delete dirNode.children[item.name];
  });
  loadFiles(currentPath);
  renderRecycleBin();
}
const explorerContent = document.getElementById('explorer-content');
if (explorerContent) {
  explorerContent.addEventListener('contextmenu', e => {
    if (inThisPC || e.target.closest('tr') || e.target.closest('th')) return;
    e.preventDefault();
    clearSelection();
    showContextMenu(e.clientX, e.clientY, false);
  });
}

function showContextMenu(x, y, hasItemSelected) {
  const menu = document.getElementById('context-menu');
  if (!menu) return;

  const canPaste = Boolean(clipboard && clipboard.items.length > 0);
  const selCount = selectedItems.length;
  const selLabel = selCount > 1 ? ` (${selCount})` : '';
  const pasteLabel = canPaste && clipboard.items.length > 1 ? ` (${clipboard.items.length})` : '';

  if (hasItemSelected) {
    menu.innerHTML = `
      ${selCount === 1 ? '<div class="ctx-item" onclick="ctxOpenSelected()"><span>📂 Open</span></div><div class="ctx-divider"></div>' : ''}
      <div class="ctx-item" onclick="clipboardAction('cut')"><span>✂️ Cut${selLabel}</span><span class="ctx-shortcut">Ctrl+X</span></div>
      <div class="ctx-item" onclick="clipboardAction('copy')"><span>📋 Copy${selLabel}</span><span class="ctx-shortcut">Ctrl+C</span></div>
      <div class="ctx-item ${canPaste ? '' : 'disabled'}" onclick="${canPaste ? 'pasteClipboard()' : ''}"><span>📌 Paste${pasteLabel}</span><span class="ctx-shortcut">Ctrl+V</span></div>
      <div class="ctx-divider"></div>
      ${selCount === 1 ? '<div class="ctx-item" onclick="renameSelected()"><span>✏️ Rename</span><span class="ctx-shortcut">F2</span></div>' : ''}
      <div class="ctx-item danger" onclick="deleteSelected()"><span>🗑️ Delete${selLabel}</span><span class="ctx-shortcut">Del</span></div>
    `;
  } else {
    menu.innerHTML = `
      <div class="ctx-item ${canPaste ? '' : 'disabled'}" onclick="${canPaste ? 'pasteClipboard()' : ''}"><span>📌 Paste${pasteLabel}</span><span class="ctx-shortcut">Ctrl+V</span></div>
      <div class="ctx-divider"></div>
      <div class="ctx-item" onclick="createNewItem(true)"><span>📁+ New Folder</span></div>
      <div class="ctx-item" onclick="createMovieLink()"><span>🔗+ New Movie Link</span></div>
      <div class="ctx-item" onclick="selectAllItems()"><span>☑️ Select All</span><span class="ctx-shortcut">Ctrl+A</span></div>
      <div class="ctx-item" onclick="refreshExplorer()"><span>↻ Refresh</span></div>
    `;
  }

  menu.style.display = 'flex';
  const menuW = menu.offsetWidth || 180;
  const menuH = menu.offsetHeight || 220;
  menu.style.left = ((x + menuW > window.innerWidth) ? (window.innerWidth - menuW - 8) : x) + 'px';
  menu.style.top = ((y + menuH > window.innerHeight) ? (window.innerHeight - menuH - 8) : y) + 'px';
}

function ctxOpenSelected() {
  if (selectedItems.length !== 1) return;
  const item = selectedItems[0];
  if (item.isDir) loadFiles(item.path);
  else openFileInNotepad(item.path);
}

function hideContextMenu() {
  const menu = document.getElementById('context-menu');
  if (menu) menu.style.display = 'none';
}

document.addEventListener('click', hideContextMenu);

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') hideContextMenu();

  const explorerWin = document.getElementById('win-explorer');
  if (!explorerWin || explorerWin.style.display !== 'flex' || inThisPC) return;
  if (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') return;

  if (e.ctrlKey && e.key.toLowerCase() === 'a') {
    e.preventDefault();
    selectAllItems();
  } else if (e.ctrlKey && e.key.toLowerCase() === 'x') {
    e.preventDefault();
    clipboardAction('cut');
  } else if (e.ctrlKey && e.key.toLowerCase() === 'c') {
    e.preventDefault();
    clipboardAction('copy');
  } else if (e.ctrlKey && e.key.toLowerCase() === 'v') {
    e.preventDefault();
    pasteClipboard();
  } else if (e.key === 'F2') {
    e.preventDefault();
    renameSelected();
  } else if (e.key === 'Delete') {
    e.preventDefault();
    deleteSelected();
  }
});
function buildFolderPlaylist(relFilePath) {
  const parts = relFilePath.split('/');
  const fileName = parts.pop();
  const folderPath = parts.join('/');
  const folderNode = getFakeNode(folderPath);

  if (!folderNode || folderNode.type !== 'dir') {
    currentPlaylist = [];
    currentPlaylistIndex = -1;
    updatePlayerNavButtons();
    return;
  }

  currentPlaylist = Object.entries(folderNode.children)
    .filter(([, node]) => node.type === 'file' && Boolean(node.url))
    .map(([name, node]) => ({
      name,
      path: folderPath ? `${folderPath}/${name}` : name,
      url: node.url
    }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

  currentPlaylistIndex = currentPlaylist.findIndex(item => item.name === fileName);
  updatePlayerNavButtons();
}

function updatePlayerNavButtons() {
  const prevBtn = document.getElementById('btn-prev-ep');
  const nextBtn = document.getElementById('btn-next-ep');
  if (prevBtn) prevBtn.disabled = currentPlaylistIndex <= 0;
  if (nextBtn) nextBtn.disabled = currentPlaylistIndex === -1 || currentPlaylistIndex >= currentPlaylist.length - 1;
}

function playAdjacentEpisode(offset) {
  const nextIdx = currentPlaylistIndex + offset;
  if (nextIdx < 0 || nextIdx >= currentPlaylist.length) return;

  currentPlaylistIndex = nextIdx;
  const episode = currentPlaylist[currentPlaylistIndex];
  updatePlayerNavButtons();
  playInMediaPlayer(episode.name, episode.url);
}

function playInMediaPlayer(title, url) {
  activeVideoUrl = url;
  const videoEl = document.getElementById('video-player');
  const frameEl = document.getElementById('player-web-frame');
  const titleEl = document.getElementById('player-title');
  const statusEl = document.getElementById('player-status');
  const playerWin = document.getElementById('win-player');

  const counterText = currentPlaylist.length > 1 && currentPlaylistIndex !== -1
    ? ` (${currentPlaylistIndex + 1}/${currentPlaylist.length})`
    : '';

  titleEl.textContent = `🎬 ${title}${counterText} - Media Player`;
  statusEl.textContent = `Playing${counterText}: ${title}`;

  videoEl.pause();
  videoEl.removeAttribute('src');
  frameEl.src = 'about:blank';

  const isDirectVideoFile = /\.(mp4|webm|ogg|mkv)(\?.*)?$/i.test(url);

  if (isDirectVideoFile) {
    frameEl.style.display = 'none';
    videoEl.style.display = 'block';
    videoEl.src = url;
    videoEl.play().catch(() => {
      statusEl.textContent = 'Stream blocked — click "Open Source Page"';
    });
  } else {
    videoEl.style.display = 'none';
    frameEl.style.display = 'block';
    frameEl.src = url;
    statusEl.textContent = `Loaded${counterText}: ${title}`;
  }

  openApp('player');

  if (playerWin) {
    playerWin.classList.remove('snapped', 'maximized');
    playerWin.classList.add('cinema-fullscreen');
    playerWin.style.top = '0px';
    playerWin.style.left = '0px';
    playerWin.style.width = '100vw';
    playerWin.style.height = '100vh';
    playerWin.style.zIndex = 9998;
  }
}

function exitCinemaFullscreen() {
  const playerWin = document.getElementById('win-player');
  if (!playerWin) return;
  playerWin.classList.remove('cinema-fullscreen');
  playerWin.classList.add('maximized');
  playerWin.style.width = '100vw';
  playerWin.style.height = 'calc(100vh - 48px)';
}

function togglePlayerFullscreen() {
  const target = document.getElementById('win-player') || document.documentElement;
  if (!document.fullscreenElement) {
    target.requestFullscreen().catch(() => {
      alert('Your browser blocked automatic fullscreen—press F11 on your keyboard for true full screen!');
    });
  } else {
    document.exitFullscreen().catch(() => {});
  }
}

const videoPlayerEl = document.getElementById('video-player');
if (videoPlayerEl) {
  videoPlayerEl.addEventListener('ended', () => {
    if (currentPlaylistIndex !== -1 && currentPlaylistIndex < currentPlaylist.length - 1) {
      playAdjacentEpisode(1);
    }
  });
}

function closeMediaPlayer() {
  const videoEl = document.getElementById('video-player');
  const frameEl = document.getElementById('player-web-frame');
  if (videoEl) {
    videoEl.pause();
    videoEl.removeAttribute('src');
  }
  if (frameEl) {
    frameEl.src = 'about:blank';
  }
  closeApp('player');
}

function openCurrentVideoInTab() {
  if (activeVideoUrl) {
    window.open(activeVideoUrl, '_blank');
  }
}
function openFileInNotepad(relFilePath) {
  const fileNode = getFakeNode(relFilePath);
  if (!fileNode || fileNode.type !== 'file') return;

  if (fileNode.url) {
    buildFolderPlaylist(relFilePath);
    const fileName = relFilePath.split('/').pop();
    playInMediaPlayer(fileName, fileNode.url);
    return;
  }

  currentFile = relFilePath;
  document.getElementById('notepad-title').textContent = `C:\\${relFilePath.replace(/\//g, '\\')} - Notepad`;
  document.getElementById('note-text').value = fileNode.content || '';
  openApp('notepad');
}

function saveNote() {
  const text = document.getElementById('note-text').value;
  const status = document.getElementById('status-msg');
  const fileNode = getFakeNode(currentFile);
  if (fileNode && fileNode.type === 'file') {
    fileNode.content = text;
  }
  status.textContent = 'Saved!';
  if (!inThisPC) loadFiles(currentPath);
  setTimeout(() => (status.textContent = ''), 2000);
}

function loadNote() {
  openFileInNotepad(currentFile);
}

const termInput = document.getElementById('term-input');
const termOutput = document.getElementById('term-output');
const termBody = document.getElementById('term-body');

if (termInput) {
  termInput.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp') {
      if (historyIndex > 0) {
        historyIndex--;
        termInput.value = cmdHistory[historyIndex];
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      if (historyIndex < cmdHistory.length - 1) {
        historyIndex++;
        termInput.value = cmdHistory[historyIndex];
      } else {
        historyIndex = cmdHistory.length;
        termInput.value = '';
      }
      return;
    }
    if (e.key !== 'Enter') return;

    const cmd = termInput.value.trim();
    const promptText = document.getElementById('term-prompt').textContent;
    termInput.value = '';
    termOutput.textContent += `${promptText} ${cmd}\n`;
    if (!cmd) return;

    cmdHistory.push(cmd);
    historyIndex = cmdHistory.length;

    const lower = cmd.toLowerCase();
    if (lower === 'cls' || lower === 'clear') {
      termOutput.textContent = '';
      return;
    }

    const dirNode = getFakeNode(currentPath);
    if (lower === 'dir' || lower === 'ls') {
      const list = Object.keys(dirNode.children).sort().join('\n');
      termOutput.textContent += (list || '(empty folder)') + '\n';
    } else if (lower.startsWith('mkdir ')) {
      const folderName = cmd.slice(6).trim();
      if (folderName && !dirNode.children[folderName]) {
        dirNode.children[folderName] = { type: 'dir', children: {} };
        termOutput.textContent += `Created folder: ${folderName}\n`;
        if (!inThisPC) loadFiles(currentPath);
      }
    } else if (lower === 'whoami') {
      termOutput.textContent += 'win11-sim\\wob-legend\n';
    } else {
      termOutput.textContent += `Simulated command: "${cmd}" (try: dir, ls, mkdir <name>, whoami, cls)\n`;
    }
    termBody.scrollTop = termBody.scrollHeight;
  });
}
const MIN_WIN_WIDTH = 320;
const MIN_WIN_HEIGHT = 220;
const snapPreview = document.getElementById('snap-preview');

document.querySelectorAll('.window').forEach(win => {
  win.addEventListener('mousedown', () => (win.style.zIndex = ++topZ));
  const header = win.querySelector('.window-header');
  let drag = false, ox, oy;
  let activeSnapZone = null;

  header.addEventListener('mousedown', e => {
    if (win.classList.contains('maximized') || win.classList.contains('cinema-fullscreen') || e.target.closest('.win-btn')) return;

    if (win.classList.contains('snapped')) {
      win.classList.remove('snapped');
      win.style.width = '680px';
      win.style.height = '440px';
    }

    drag = true;
    activeSnapZone = null;
    win.classList.add('dragging');
    ox = e.clientX - win.offsetLeft;
    oy = e.clientY - win.offsetTop;
  });

  document.addEventListener('mousemove', e => {
    if (!drag) return;

    win.style.left = (e.clientX - ox) + 'px';
    win.style.top = Math.max(0, e.clientY - oy) + 'px';

    if (!snapPreview) return;
    const screenW = window.innerWidth;
    const usableH = window.innerHeight - 48;
    const edgeThreshold = 18;

    if (e.clientX <= edgeThreshold) {
      activeSnapZone = 'left';
      snapPreview.style.display = 'block';
      snapPreview.style.left = '6px';
      snapPreview.style.top = '6px';
      snapPreview.style.width = (screenW / 2 - 9) + 'px';
      snapPreview.style.height = (usableH - 12) + 'px';
    } else if (e.clientX >= screenW - edgeThreshold) {
      activeSnapZone = 'right';
      snapPreview.style.display = 'block';
      snapPreview.style.left = (screenW / 2 + 3) + 'px';
      snapPreview.style.top = '6px';
      snapPreview.style.width = (screenW / 2 - 9) + 'px';
      snapPreview.style.height = (usableH - 12) + 'px';
    } else if (e.clientY <= 10) {
      activeSnapZone = 'top';
      snapPreview.style.display = 'block';
      snapPreview.style.left = '6px';
      snapPreview.style.top = '6px';
      snapPreview.style.width = (screenW - 12) + 'px';
      snapPreview.style.height = (usableH - 12) + 'px';
    } else {
      activeSnapZone = null;
      snapPreview.style.display = 'none';
    }
  });

  document.addEventListener('mouseup', () => {
    if (!drag) return;
    drag = false;
    win.classList.remove('dragging');

    if (snapPreview) snapPreview.style.display = 'none';

    if (activeSnapZone) {
      const screenW = window.innerWidth;
      const usableH = window.innerHeight - 48;

      if (activeSnapZone === 'left') {
        win.classList.add('snapped');
        win.style.left = '0px';
        win.style.top = '0px';
        win.style.width = (screenW / 2) + 'px';
        win.style.height = usableH + 'px';
      } else if (activeSnapZone === 'right') {
        win.classList.add('snapped');
        win.style.left = (screenW / 2) + 'px';
        win.style.top = '0px';
        win.style.width = (screenW / 2) + 'px';
        win.style.height = usableH + 'px';
      } else if (activeSnapZone === 'top') {
        win.classList.add('maximized');
      }
      activeSnapZone = null;
    }
  });

  ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach(dir => {
    const handle = document.createElement('div');
    handle.className = `resizer ${dir}`;
    win.appendChild(handle);

    handle.addEventListener('mousedown', e => {
      if (win.classList.contains('maximized') || win.classList.contains('cinema-fullscreen')) return;
      e.preventDefault();
      e.stopPropagation();

      win.classList.remove('snapped');
      win.style.zIndex = ++topZ;
      win.classList.add('resizing');

      const startX = e.clientX, startY = e.clientY;
      const startW = win.offsetWidth, startH = win.offsetHeight;
      const startL = win.offsetLeft, startT = win.offsetTop;

      function onMouseMove(ev) {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        if (dir.includes('e')) win.style.width = Math.max(MIN_WIN_WIDTH, startW + dx) + 'px';
        if (dir.includes('s')) win.style.height = Math.max(MIN_WIN_HEIGHT, startH + dy) + 'px';
        if (dir.includes('w')) {
          const newW = Math.max(MIN_WIN_WIDTH, startW - dx);
          win.style.width = newW + 'px';
          win.style.left = (startL + (startW - newW)) + 'px';
        }
        if (dir.includes('n')) {
          const newH = Math.max(MIN_WIN_HEIGHT, startH - dy);
          win.style.height = newH + 'px';
          win.style.top = (startT + (startH - newH)) + 'px';
        }
      }

      function onMouseUp() {
        win.classList.remove('resizing');
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
      }

      document.addEventListener('mousemove', onMouseMove);
      document.addEventListener('mouseup', onMouseUp);
    });
  });
});
let activeSysCategory = 'summary';
let currentSysRows = [];

function countLibraryItems(dirNode) {
  let stats = { folders: 0, videos: 0 };
  if (!dirNode || !dirNode.children) return stats;

  for (const node of Object.values(dirNode.children)) {
    if (node.type === 'dir') {
      stats.folders++;
      const sub = countLibraryItems(node);
      stats.folders += sub.folders;
      stats.videos += sub.videos;
    } else if (node.type === 'file' && node.url) {
      stats.videos++;
    }
  }
  return stats;
}

function getSysInfoData() {
  const cores = navigator.hardwareConcurrency || 4;
  const ram = navigator.deviceMemory ? `${navigator.deviceMemory}.0 GB` : '16.0 GB';
  const counts = countLibraryItems(getFakeNode('movies'));
  const dbActive = (typeof SAVED_FAKE_FS !== 'undefined') ? 'Active (movies_db.js)' : 'Browser Session / LocalStorage';
  const nowStr = new Date().toLocaleString();

  return {
    summary: [
      ['OS Name', 'Microsoft Windows 11 Pro (WebVM)'],
      ['Version', '10.0.26100 Build 26100'],
      ['Other OS Description', 'WebOS Desktop Environment'],
      ['OS Manufacturer', 'Microsoft / WebVM Simulator'],
      ['System Name', 'WIN11-WEBVM'],
      ['System Manufacturer', 'WebVM Virtual Platform'],
      ['System Model', 'Virtual Machine x64-based PC'],
      ['System Type', 'x64-based PC'],
      ['Processor', `Virtual CPU @ 3.40 GHz, ${cores} Core(s), ${cores} Logical Processor(s)`],
      ['BIOS Version/Date', 'WebVM UEFI v2.8, 2026'],
      ['SMBIOS Version', '3.5'],
      ['Windows Directory', 'C:\\Windows'],
      ['System Directory', 'C:\\Windows\\system32'],
      ['Boot Device', '\\Device\\HarddiskVolume1'],
      ['Locale', navigator.language || 'nl-NL'],
      ['Time Zone', Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Amsterdam'],
      ['Installed Physical Memory (RAM)', ram],
      ['Total Physical Memory', ram],
      ['Available Physical Memory', '11.4 GB'],
      ['Virtualization-based security', 'Running']
    ],
    hardware: [
      ['I/O Port 0x00000000-0x00000CF7', 'PCI Express Root Complex'],
      ['IRQ 0', 'System timer'],
      ['IRQ 14', 'Virtual Storage Controller (C:)'],
      ['Memory Address 0xA0000-0xBFFFF', 'WebGL / HTML5 Display Adapter']
    ],
    components: [
      ['Display Name', 'WebOS Virtual Display Adapter'],
      ['Resolution', `${window.screen.width} x ${window.screen.height} x 60 hertz`],
      ['Viewport Size', `${window.innerWidth} x ${window.innerHeight} pixels`],
      ['Sound Device', 'HTML5 Media Player Audio Engine'],
      ['Network Adapter', navigator.onLine ? 'Connected (Virtual Ethernet)' : 'Offline']
    ],
    storage: [
      ['Drive', 'C:'],
      ['Description', 'Local Fixed Disk'],
      ['File System', 'WebFS (JSON Virtual Drive)'],
      ['Total Size', '256.00 GB'],
      ['Free Space', '158.40 GB'],
      ['Movies Root Path', 'C:\\movies'],
      ['Total Movie Folders', `${counts.folders} folders`],
      ['Total Playable Links (.mp4)', `${counts.videos} episodes / movies`],
      ['Database Mount Status', dbActive],
      ['Last Scanned', nowStr]
    ],
    software: [
      ['User Agent', navigator.userAgent],
      ['Platform', navigator.platform || 'Win32'],
      ['Cookies / Storage Enabled', navigator.cookieEnabled ? 'Yes' : 'No'],
      ['Installed Apps', 'File Explorer, Media Player, Chrome, Edge, Notepad, Terminal, Paint, Calculator, Settings']
    ]
  };
}

function selectSysCategory(category, el) {
  activeSysCategory = category;
  document.querySelectorAll('#msinfo-tree div').forEach(d => d.classList.remove('active'));
  if (el) el.classList.add('active');
  updateSystemInfo();
}

function updateSystemInfo() {
  const pane = document.getElementById('msinfo-pane');
  if (!pane) return;

  const allData = getSysInfoData();
  currentSysRows = allData[activeSysCategory] || allData.summary;
  renderSysInfoRows(currentSysRows);
}

function renderSysInfoRows(rows) {
  const pane = document.getElementById('msinfo-pane');
  if (!pane) return;

  pane.innerHTML = `
    <table class="msinfo-table">
      <thead>
        <tr>
          <th style="width: 42%;">Item</th>
          <th>Value</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(([item, val]) => `<tr><td>${item}</td><td>${val}</td></tr>`).join('')}
      </tbody>
    </table>
  `;
}

function filterSysInfoTable(query) {
  const q = query.trim().toLowerCase();
  if (!q) {
    renderSysInfoRows(currentSysRows);
    return;
  }
  const filtered = currentSysRows.filter(([item, val]) =>
    item.toLowerCase().includes(q) || String(val).toLowerCase().includes(q)
  );
  renderSysInfoRows(filtered);
}

function copySystemSpecs() {
  const rows = getSysInfoData().summary.concat(getSysInfoData().storage);
  const formatted = rows.map(([k, v]) => `${k.padEnd(32, ' ')}: ${v}`).join('\n');
  navigator.clipboard.writeText(formatted).then(() => {
    alert('System Information copied to clipboard!');
  });
}

function exportSysInfoNfo() {
  const rows = getSysInfoData().summary.concat(getSysInfoData().storage);
  const content = [
    '====================================================================',
    ' WINDOWS 11 WEBVM - SYSTEM INFORMATION',
    '====================================================================',
    ...rows.map(([k, v]) => `${k.padEnd(32, ' ')} : ${v}`),
    '===================================================================='
  ].join('\n');

  const blob = new Blob([content], { type: 'text/plain' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'SystemInfo.nfo';
  link.click();
  URL.revokeObjectURL(link.href);
}
function openRecycleBin() {
  openApp('recycle');
  renderRecycleBin();
}

function renderRecycleBin() {
  const box = document.getElementById('recycle-content');
  if (!box) return;
  if (recycleItems.length === 0) {
    box.innerHTML = `<div style="padding:24px; text-align:center; color:#6b7280;">Recycle Bin is empty.</div>`;
    return;
  }
  box.innerHTML = `<table class="file-table"><thead><tr><th>Name</th><th>Original Location</th><th>Action</th></tr></thead><tbody>` +
    recycleItems.map((it, idx) => `<tr><td>${it.node.type === 'dir' ? '📁' : '🎬'} ${it.name}</td><td>C:\\${it.originPath.replace(/\//g, '\\')}</td><td><button onclick="restoreRecycleItem(${idx})">♻️ Restore</button></td></tr>`).join('') +
    `</tbody></table>`;
}

function restoreRecycleItem(index) {
  const item = recycleItems.splice(index, 1)[0];
  if (!item) return;
  const targetDir = getFakeNode(item.originPath) || FAKE_FS[""];
  targetDir.children[item.name] = item.node;
  renderRecycleBin();
  if (!inThisPC && currentPath === item.originPath) loadFiles(currentPath);
}

function restoreAllRecycle() {
  while (recycleItems.length > 0) restoreRecycleItem(0);
}

function emptyRecycleBin() {
  if (recycleItems.length === 0) return;
  if (confirm('Permanently delete all items in the Recycle Bin?')) {
    recycleItems = [];
    renderRecycleBin();
  }
}

function setThemeMode(mode) {
  document.body.classList.toggle('dark-mode', mode === 'dark');
}

function toggleDarkModeTile(el) {
  el.classList.toggle('active');
  setThemeMode(el.classList.contains('active') ? 'dark' : 'light');
}

function setWallpaper(bg) {
  document.body.style.background = bg;
}

let calcExpr = '';
function calcInput(val) {
  calcExpr += val;
  document.getElementById('calc-display').value = calcExpr;
}
function calcClear() {
  calcExpr = '';
  document.getElementById('calc-display').value = '0';
}
function calcBack() {
  calcExpr = calcExpr.slice(0, -1);
  document.getElementById('calc-display').value = calcExpr || '0';
}
function calcEqual() {
  try {
    calcExpr = String(Function('"use strict";return (' + calcExpr + ')')());
    document.getElementById('calc-display').value = calcExpr;
  } catch {
    document.getElementById('calc-display').value = 'Error';
    calcExpr = '';
  }
}

const paintCanvas = document.getElementById('paint-canvas');
if (paintCanvas) {
  const ctx = paintCanvas.getContext('2d');
  let painting = false;
  paintCanvas.addEventListener('mousedown', e => { painting = true; ctx.beginPath(); ctx.moveTo(e.offsetX, e.offsetY); });
  paintCanvas.addEventListener('mousemove', e => {
    if (!painting) return;
    ctx.strokeStyle = document.getElementById('paint-color').value;
    ctx.lineWidth = document.getElementById('paint-size').value;
    ctx.lineCap = 'round';
    ctx.lineTo(e.offsetX, e.offsetY);
    ctx.stroke();
  });
  window.addEventListener('mouseup', () => (painting = false));
}
function clearPaint() {
  const c = document.getElementById('paint-canvas');
  if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height);
}
function attemptLogin() {
  const userInput = document.getElementById('login-username');
  const passInput = document.getElementById('login-password');
  const errorEl = document.getElementById('login-error');
  const screenEl = document.getElementById('win-login-screen');
  if (!userInput || !passInput || !screenEl) return;

  const enteredUser = userInput.value.trim();
  const enteredPass = passInput.value;

  if (enteredUser === 'Wob Legend' && enteredPass === 'hacker4ever') {
    errorEl.textContent = '';
    userInput.value = '';
    passInput.value = '';
    screenEl.classList.add('unlocked');
  } else {
    errorEl.textContent = 'The username or password is incorrect. Try again.';
    passInput.value = '';
    if (enteredUser !== 'Wob Legend') userInput.focus();
    else passInput.focus();
  }
}

function lockScreen() {
  const screenEl = document.getElementById('win-login-screen');
  const userInput = document.getElementById('login-username');
  const passInput = document.getElementById('login-password');
  const errorEl = document.getElementById('login-error');
  if (!screenEl) return;
  if (errorEl) errorEl.textContent = '';
  screenEl.classList.remove('unlocked');
  if (userInput) userInput.value = '';
  if (passInput) passInput.value = '';
  if (userInput) setTimeout(() => userInput.focus(), 100);
}

window.addEventListener('DOMContentLoaded', () => {
  const userInput = document.getElementById('login-username');
  if (userInput) userInput.focus();
});

function toggleFlyout(id) {
  const target = document.getElementById(id);
  if (!target) return;
  const isOpen = target.style.display === 'block';
  document.querySelectorAll('.flyout-panel').forEach(p => (p.style.display = 'none'));
  if (!isOpen) {
    target.style.display = 'block';
    if (id === 'calendar-flyout') renderMiniCalendar();
  }
}

function renderMiniCalendar() {
  const now = new Date();
  document.getElementById('cal-header').textContent = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const grid = document.getElementById('cal-grid');
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  let html = ['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => `<strong>${d}</strong>`).join('');
  for (let i = 0; i < firstDay; i++) html += `<div></div>`;
  for (let d = 1; d <= daysInMonth; d++) {
    html += `<div class="cal-day ${d === now.getDate() ? 'today' : ''}">${d}</div>`;
  }
  grid.innerHTML = html;
}

const desktopEl = document.getElementById('desktop');
if (desktopEl) {
  desktopEl.addEventListener('contextmenu', e => {
    if (e.target.closest('.desktop-icon')) return;
    e.preventDefault();
    showDesktopContextMenu(e.clientX, e.clientY);
  });
}

function showDesktopContextMenu(x, y) {
  const menu = document.getElementById('context-menu');
  if (!menu) return;

  const isDark = document.body.classList.contains('dark-mode');

  menu.innerHTML = `
    <div class="ctx-item" onclick="createDesktopFolder()"><span>📁+ New Folder on Desktop</span></div>
    <div class="ctx-item" onclick="refreshDesktop()"><span>↻ Refresh</span></div>
    <div class="ctx-divider"></div>
    <div class="ctx-item" onclick="cycleWallpaper()"><span>🖼️ Next Wallpaper</span></div>
    <div class="ctx-item" onclick="setThemeMode('${isDark ? 'light' : 'dark'}')"><span>${isDark ? '☀️ Switch to Light Mode' : '🌙 Switch to Dark Mode'}</span></div>
    <div class="ctx-divider"></div>
    <div class="ctx-item" onclick="openApp('settings')"><span>⚙️ Personalize</span></div>
    <div class="ctx-item" onclick="openTerminal()"><span>⬛ Open in Terminal</span></div>
  `;

  menu.style.display = 'flex';
  const menuW = menu.offsetWidth || 200;
  const menuH = menu.offsetHeight || 220;
  menu.style.left = ((x + menuW > window.innerWidth) ? (window.innerWidth - menuW - 8) : x) + 'px';
  menu.style.top = ((y + menuH > window.innerHeight) ? (window.innerHeight - menuH - 8) : y) + 'px';
}

function createDesktopFolder() {
  const name = prompt('Enter new Desktop folder name:', 'New Folder');
  if (!name || !name.trim()) return;
  const cleanName = name.trim();

  if (FAKE_FS[""].children[cleanName]) {
    alert(`A folder named "${cleanName}" already exists on C:\\.`);
    return;
  }

  FAKE_FS[""].children[cleanName] = { type: 'dir', children: {} };

  const iconDiv = document.createElement('div');
  iconDiv.className = 'desktop-icon';
  iconDiv.ondblclick = () => openDesktopFolder(cleanName);
  iconDiv.innerHTML = `<div class="icon-box" style="background:#eab308;">📁</div><span>${cleanName}</span>`;
  document.getElementById('desktop').appendChild(iconDiv);

  if (!inThisPC && currentPath === '') loadFiles('');
}

function refreshDesktop() {
  const desk = document.getElementById('desktop');
  desk.style.opacity = '0.4';
  setTimeout(() => { desk.style.opacity = '1'; }, 120);
}

const WALLPAPERS = [
  'radial-gradient(circle at 30% 30%, #3b82f6, #1d4ed8 45%, #0f172a 90%)',
  'linear-gradient(135deg, #0f172a, #1e1b4b, #312e81)',
  'linear-gradient(135deg, #064e3b, #047857, #10b981)',
  'linear-gradient(135deg, #7c2d12, #c2410c, #fb923c)'
];
let wpIndex = 0;

function cycleWallpaper() {
  wpIndex = (wpIndex + 1) % WALLPAPERS.length;
  setWallpaper(WALLPAPERS[wpIndex]);
}

function updateClock() {
  const d = new Date();
  const clockEl = document.getElementById('clock');
  if (clockEl) {
    clockEl.innerHTML = `${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}<br>${d.toLocaleDateString()}`;
  }
}
setInterval(updateClock, 1000);
updateClock();
// =========================================================
// MOBILE & TOUCH SCREEN SUPPORT
// =========================================================
const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

if (isTouchDevice) {
  // 1. Allow single-tap to open desktop icons on touch screens
  document.querySelectorAll('.desktop-icon').forEach(icon => {
    const dblAction = icon.getAttribute('ondblclick');
    if (dblAction) {
      icon.setAttribute('onclick', dblAction);
    }
  });

  // 2. Allow single-tap on File Explorer rows (unless tapping the checkbox)
  const expContainer = document.getElementById('explorer-content');
  if (expContainer) {
    expContainer.addEventListener('click', e => {
      if (e.target.closest('.file-checkbox') || e.target.closest('th')) return;
      const driveCard = e.target.closest('.drive-card');
      if (driveCard) {
        loadFiles('');
        return;
      }
      const row = e.target.closest('tr[data-path]');
      if (row && !e.ctrlKey && !e.shiftKey) {
        const targetPath = row.dataset.path;
        if (row.dataset.isdir === 'true') loadFiles(targetPath);
        else openFileInNotepad(targetPath);
      }
    });
  }

  // 3. Touch drawing support for Paint canvas
  const touchCanvas = document.getElementById('paint-canvas');
  if (touchCanvas) {
    const tCtx = touchCanvas.getContext('2d');
    let touchDrawing = false;

    touchCanvas.addEventListener('touchstart', e => {
      e.preventDefault();
      const rect = touchCanvas.getBoundingClientRect();
      const touch = e.touches[0];
      touchDrawing = true;
      tCtx.beginPath();
      tCtx.moveTo(touch.clientX - rect.left, touch.clientY - rect.top);
    }, { passive: false });

    touchCanvas.addEventListener('touchmove', e => {
      if (!touchDrawing) return;
      e.preventDefault();
      const rect = touchCanvas.getBoundingClientRect();
      const touch = e.touches[0];
      tCtx.strokeStyle = document.getElementById('paint-color').value;
      tCtx.lineWidth = document.getElementById('paint-size').value;
      tCtx.lineCap = 'round';
      tCtx.lineTo(touch.clientX - rect.left, touch.clientY - rect.top);
      tCtx.stroke();
    }, { passive: false });

    touchCanvas.addEventListener('touchend', () => {
      touchDrawing = false;
    });
  }
}
