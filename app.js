document.addEventListener('DOMContentLoaded', () => {
    const oldInput = document.getElementById('old-sitemap');
    const newInput = document.getElementById('new-sitemap');
    const processBtn = document.getElementById('process-btn');
    const resultsSection = document.getElementById('results-section');
    const resultsContent = document.getElementById('results-content');
    const downloadsSection = document.getElementById('downloads-section');
    const downloadOldCsv = document.getElementById('download-old-csv');
    const downloadNewCsv = document.getElementById('download-new-csv');

    let oldFile = null;
    let newFile = null;

    // Handle file inputs and UI updates
    function setupFileInput(input, fileNameElId, dropAreaId) {
        const fileNameEl = document.getElementById(fileNameElId);
        const dropArea = document.getElementById(dropAreaId);

        input.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                fileNameEl.textContent = file.name;
                updateButtonState();
            } else {
                fileNameEl.textContent = '';
                updateButtonState();
            }
        });

        // Add drag & drop styles
        dropArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropArea.classList.add('dragover');
        });

        dropArea.addEventListener('dragleave', () => {
            dropArea.classList.remove('dragover');
        });

        dropArea.addEventListener('drop', (e) => {
            e.preventDefault();
            dropArea.classList.remove('dragover');

            if (e.dataTransfer.files.length > 0) {
                input.files = e.dataTransfer.files;
                // Dispatch change event to update text and state
                input.dispatchEvent(new Event('change'));
            }
        });
    }

    setupFileInput(oldInput, 'old-file-name', 'old-sitemap-drop');
    setupFileInput(newInput, 'new-file-name', 'new-sitemap-drop');

    function updateButtonState() {
        if (oldInput.files.length > 0 && newInput.files.length > 0) {
            processBtn.disabled = false;
        } else {
            processBtn.disabled = true;
        }
    }

    processBtn.addEventListener('click', async () => {
        if (oldInput.files.length === 0 || newInput.files.length === 0) return;

        oldFile = oldInput.files[0];
        newFile = newInput.files[0];

        processBtn.disabled = true;
        processBtn.textContent = 'Processing...';

        try {
            const [oldText, newText] = await Promise.all([
                readFileAsText(oldFile),
                readFileAsText(newFile)
            ]);

            const oldData = parseSitemap(oldText);
            const newData = parseSitemap(newText);

            // Generate CSV downloads
            setupDownload(downloadOldCsv, 'old_sitemap.csv', generateCSV(oldData));
            setupDownload(downloadNewCsv, 'new_sitemap.csv', generateCSV(newData));
            downloadsSection.classList.remove('hidden');

            // Compare URLs
            const oldUrls = new Set(oldData.map(item => item.loc));
            const newUrls = new Set(newData.map(item => item.loc));

            const addedUrls = [...newUrls].filter(url => !oldUrls.has(url));
            const removedUrls = [...oldUrls].filter(url => !newUrls.has(url));

            displayResults(addedUrls, removedUrls);

        } catch (error) {
            console.error(error);
            alert('Error processing files. Please ensure they are valid XML sitemaps.');
        } finally {
            processBtn.disabled = false;
            processBtn.textContent = 'Compare Sitemaps';
        }
    });

    function readFileAsText(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(e);
            reader.readAsText(file);
        });
    }

    function parseSitemap(xmlText) {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, "text/xml");
        const urls = xmlDoc.getElementsByTagName('url');

        const data = [];
        for (let i = 0; i < urls.length; i++) {
            const urlNode = urls[i];
            const getTagText = (tag) => {
                const node = urlNode.getElementsByTagName(tag)[0];
                return node ? node.textContent : '';
            };

            data.push({
                loc: getTagText('loc'),
                lastmod: getTagText('lastmod'),
                changefreq: getTagText('changefreq'),
                priority: getTagText('priority')
            });
        }
        return data;
    }

    function generateCSV(data) {
        if (data.length === 0) return "loc,lastmod,changefreq,priority\n";

        const headers = ['loc', 'lastmod', 'changefreq', 'priority'];
        const csvRows = [headers.join(',')];

        for (const row of data) {
            const values = headers.map(header => {
                const escaped = ('' + (row[header] || '')).replace(/"/g, '""');
                return `"${escaped}"`;
            });
            csvRows.push(values.join(','));
        }

        return csvRows.join('\n');
    }

    function setupDownload(linkEl, filename, csvContent) {
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        linkEl.setAttribute('href', url);
        linkEl.setAttribute('download', filename);
    }

    function displayResults(added, removed) {
        resultsSection.classList.remove('hidden');
        resultsContent.innerHTML = '';

        let html = '';

        html += `<p class="added-msg">Here are the URLs that were added to the site, since we last checked.</p>`;

        if (added.length > 0) {
            html += `<ul>`;
            added.forEach(url => {
                const escapedUrl = escapeHtml(url);
                html += `<li><a href="${escapedUrl}" target="_blank" rel="noopener noreferrer">${escapedUrl}</a></li>`;
            });
            html += `</ul>`;

        } else {
            html += `<p class="added-msg" style="color: var(--text-secondary); margin-bottom: 1.5rem;">None</p>`;
        }

        if (removed.length > 0) {
            html += `<p class="removed-msg">Here are the URLs that were removed from the site.</p>`;
            html += `<ul>`;
            removed.forEach(url => {
                const escapedUrl = escapeHtml(url);
                html += `<li><a href="${escapedUrl}" target="_blank" rel="noopener noreferrer">${escapedUrl}</a></li>`;
            });
            html += `</ul>`;
        } else {
            html += `<p class="removed-msg" style="color: var(--text-secondary);">No URLs were removed from the site.</p>`;
        }

        resultsContent.innerHTML = html;

        // Scroll to results
        resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
});
