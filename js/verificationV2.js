let vf2CurrentComponents = [];

function escapeV2Html(str) {
    return String(str === undefined || str === null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function parseV2Components(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    try {
        const parsed = JSON.parse(String(raw));
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        console.warn('Invalid Components JSON:', raw, e);
        return [];
    }
}

function formatV2Target(comp) {
    const target = (comp && comp.target !== undefined && comp.target !== null) ? String(comp.target).trim() : '';
    const unit = (comp && comp.unit !== undefined && comp.unit !== null) ? String(comp.unit).trim() : '';
    if (!target && !unit) return '—';
    return unit ? `${target} ${unit}`.trim() : target;
}

function formatV2SanctionText(status, noAndDate) {
    const s = String(status || '').trim();
    const d = String(noAndDate || '').trim();
    if (!s && !d) return '—';
    const lower = s.toLowerCase();
    if (lower === 'accorded' && d) {
        if (/^vide\b/i.test(d)) return `Accorded ${d}`;
        if (/^no\.?\s/i.test(d)) return `Accorded vide ${d}`;
        return `Accorded vide No. ${d}`;
    }
    if (lower === 'not accorded') return 'Not Accorded';
    if (d) {
        if (/^vide\b/i.test(d)) return `${s} ${d}`;
        if (/^no\.?\s/i.test(d)) return `${s} vide ${d}`;
        return `${s} vide No. ${d}`;
    }
    return s;
}

function renderV2Components(components) {
    const tbody = document.getElementById('vf2ComponentsBody');
    const table = document.getElementById('vf2ComponentsTable');
    const emptyMsg = document.getElementById('vf2NoComponentsMsg');
    if (!tbody || !table || !emptyMsg) return;

    tbody.innerHTML = '';

    if (!components || components.length === 0) {
        table.style.display = 'none';
        emptyMsg.style.display = 'block';
        return;
    }

    table.style.display = 'table';
    emptyMsg.style.display = 'none';

    components.forEach((c, idx) => {
        const compName = escapeV2Html(c.component || '');
        const targetText = escapeV2Html(formatV2Target(c));
        const achievedVal = escapeV2Html(c.achieved !== undefined && c.achieved !== null ? c.achieved : '');

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="padding:10px 12px; border-bottom:1px solid var(--border-color); color:var(--text-secondary);">${idx + 1}</td>
            <td style="padding:10px 12px; border-bottom:1px solid var(--border-color); font-weight:500;">${compName}</td>
            <td style="padding:10px 12px; border-bottom:1px solid var(--border-color);">${targetText}</td>
            <td style="padding:8px 12px; border-bottom:1px solid var(--border-color);">
                <input type="text" class="form-control vf2-comp-achieved" data-comp-idx="${idx}"
                    value="${achievedVal}" placeholder="e.g. 1 No or Completed" style="padding:6px 10px; font-size:13px;" />
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function collectV2Components() {
    if (!vf2CurrentComponents || vf2CurrentComponents.length === 0) {
        return { valid: true, components: undefined };
    }

    const inputs = document.querySelectorAll('#vf2ComponentsBody .vf2-comp-achieved');
    const updated = vf2CurrentComponents.map(c => ({ ...c }));

    for (let i = 0; i < inputs.length; i++) {
        const inp = inputs[i];
        const idx = parseInt(inp.dataset.compIdx, 10);
        const val = inp.value.trim();
        if (!val) {
            return {
                valid: false,
                missingName: (updated[idx] && updated[idx].component) || `Component ${idx + 1}`,
                inputEl: inp
            };
        }
        updated[idx].achieved = val;
    }

    return { valid: true, components: updated };
}

function fetchVerificationV2Work() {
    const code = document.getElementById('vf2Workcode').value.trim().toUpperCase();
    const notFound = document.getElementById('vf2NotFound');
    const banner = document.getElementById('vf2FoundBanner');
    const fields = document.getElementById('vf2WorkFields');

    notFound.style.display = 'none';
    banner.style.display = 'none';
    fields.style.display = 'none';
    vf2CurrentComponents = [];
    renderV2Components([]);

    if (!code) return;

    // Clear existing images and fields before fetching
    removeV2Photo(1);
    removeV2Photo(2);

    document.getElementById('vf2PhotoPreview1').style.display = 'block';
    document.getElementById('vf2PhotoPlaceholder1').style.display = 'none';
    if (typeof showLoader === 'function') showLoader('vf2PhotoImg1');

    document.getElementById('vf2PhotoPreview2').style.display = 'block';
    document.getElementById('vf2PhotoPlaceholder2').style.display = 'none';
    if (typeof showLoader === 'function') showLoader('vf2PhotoImg2');

    const textFields = [
        'vf2DateReceipt', 'vf2WorkName', 'vf2Constituency', 'vf2Scheme', 'vf2ModeTendering',
        'vf2Dept', 'vf2Agency', 'vf2Block', 'vf2Location',
        'vf2AACost', 'vf2AllottedCost', 'vf2Claim',
        'vf2AdminApproval', 'vf2AANoDate', 'vf2PositionTS', 'vf2TSNoDate',
        'vf2DateVisit', 'vf2AssistingOfficer', 'vf2Remarks', 'vf2LeftOut',
        'vf2CompletionStatus', 'vf2Signboard', 'vf2Quality'
    ];
    textFields.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    document.getElementById('vf2WorkDocument').innerHTML = '';

    // Relock sections during fetch
    ['vf2Section2', 'vf2SectionDoc', 'vf2Section3', 'vf2ActionsWrap'].forEach(id => {
        document.getElementById(id).classList.add('vf-locked');
    });

    document.getElementById('vf2Workcode').disabled = true;
    const btn = document.getElementById('vf2FetchBtn');
    const origBtnHtml = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Fetching...';
    btn.disabled = true;

    google.script.run
        .withSuccessHandler(function (data) {
            document.getElementById('vf2Workcode').disabled = false;
            btn.innerHTML = origBtnHtml;
            btn.disabled = false;

            if (!data || !data.code) {
                notFound.style.display = 'flex';
                removeV2Photo(1);
                removeV2Photo(2);
                return;
            }

            // Fill disabled fields
            document.getElementById('vf2DateReceipt').value = data.recieptdate || data.date || data['date of receipt'] || '';
            document.getElementById('vf2WorkName').value = data.name || '';
            const constituency = (data.constituency || '').trim();
            document.getElementById('vf2Constituency').value = constituency;
            document.getElementById('vf2Scheme').value = constituency ? `CDF, ${constituency}` : '';
            document.getElementById('vf2ModeTendering').value = data['mode of tendering'] || data['mode of tendering (e-tender/gem/others)'] || '';
            document.getElementById('vf2Dept').value = data.dept || '';
            document.getElementById('vf2Agency').value = data.agency || '';
            document.getElementById('vf2Block').value = data.block || '';
            document.getElementById('vf2Location').value = data.location || '';
            document.getElementById('vf2AACost').value = 'Rs. ' + String(data.cost || '0') + ' Lakhs';
            document.getElementById('vf2AllottedCost').value = 'Rs. ' + String(data.allotted || '0') + ' Lakhs';
            document.getElementById('vf2Claim').value = 'Rs. ' + String(data.claim || '0') + ' Lakhs';

            // Split A/A and TS fields
            document.getElementById('vf2AdminApproval').value = data['position a/a'] || data['position aa'] || data['position of a/a'] || '';
            document.getElementById('vf2AANoDate').value = data['a/a no. & date'] || data['aa no. & date'] || data['a/a no and date'] || data['aa no and date'] || '';
            document.getElementById('vf2PositionTS').value = data['position of technical sanction'] || data['position ts'] || data['technical sanction'] || '';
            document.getElementById('vf2TSNoDate').value = data['technical sanction no. & date'] || data['ts no. & date'] || data['technical sanction no and date'] || data['ts no and date'] || '';

            fields.style.display = 'grid';
            banner.style.display = 'flex';
            const safeName = data.name || '';
            document.getElementById('vf2FoundMsg').textContent =
                `Work "${data.code}" loaded - ${safeName.substring(0, 60)}${safeName.length > 60 ? '...' : ''}`;

            // Parse & render components from Google Sheet
            vf2CurrentComponents = parseV2Components(data.components);
            renderV2Components(vf2CurrentComponents);

            // Preload Section 2 verification fields
            const compStat = data['completion status'] || data['whether completed / in-completed'] || '';
            document.getElementById('vf2CompletionStatus').value = compStat;

            document.getElementById('vf2Signboard').value = data['signboard installed'] || data['sign board installed (yes/no)'] || '';
            document.getElementById('vf2Quality').value = data['quality of work'] || '';

            let dv = data['date of visit'] || '';
            if (dv && dv.includes('-') && dv.split('-')[0].length === 2) {
                const p = dv.split('-');
                dv = `${p[2]}-${p[1]}-${p[0]}`;
            }
            document.getElementById('vf2DateVisit').value = dv;

            document.getElementById('vf2AssistingOfficer').value = data['assisting officer'] || data['name and designation of assisting officer'] || '';
            document.getElementById('vf2Remarks').value = data['verifying officer remarks'] || data['remarks of verifying officer/official'] || '';
            document.getElementById('vf2LeftOut').value = data['left out items'] || data['if incomplete specify left out items'] || '';
            toggleV2LeftOut();

            // Unlock sections
            ['vf2Section2', 'vf2SectionDoc', 'vf2Section3', 'vf2ActionsWrap'].forEach(id => {
                document.getElementById(id).classList.remove('vf-locked');
            });

            // Show document if available
            const docUrl = data.document || data.Document || data.Doc || data.doc;
            if (docUrl) {
                document.getElementById('vf2WorkDocument').innerHTML = '<a href="' + docUrl + '" target="_blank" style="color:var(--primary);text-decoration:none;"><i class="fa-solid fa-file-pdf"></i> View Document</a>';
            } else {
                document.getElementById('vf2WorkDocument').innerHTML = '<span style="color:var(--text-muted);font-weight:400;">N/A</span>';
            }

            // Preload existing photos dynamically from Drive
            const processPhotos = (photos) => {
                if (photos && photos[0]) {
                    const img1 = document.getElementById('vf2PhotoImg1');
                    img1.dataset.driveUrl = photos[0];
                    img1.dataset.isNew = 'false';
                    img1.onload = () => hideLoader('vf2PhotoImg1');
                    img1.onerror = () => hideLoader('vf2PhotoImg1');
                    img1.src = getThumbUrl(photos[0]);
                } else {
                    removeV2Photo(1);
                }

                if (photos && photos[1]) {
                    const img2 = document.getElementById('vf2PhotoImg2');
                    img2.dataset.driveUrl = photos[1];
                    img2.dataset.isNew = 'false';
                    img2.onload = () => hideLoader('vf2PhotoImg2');
                    img2.onerror = () => hideLoader('vf2PhotoImg2');
                    img2.src = getThumbUrl(photos[1]);
                } else {
                    removeV2Photo(2);
                }
            };
            google.script.run
                .withSuccessHandler(processPhotos)
                .withFailureHandler(() => processPhotos(['', '']))
                .getWorkPhotos(sessionStorage.getItem('cdf_auth_token'), code, data.worksyear || '');

            // Show Print button if status is In Progress or Completed
            const vStatus = (data['verification status'] || data.status || '').toLowerCase();
            document.getElementById('vf2PrintBtn').style.display =
                (vStatus === 'in progress' || vStatus === 'completed') ? 'inline-flex' : 'none';
        })
        .withFailureHandler(function () {
            document.getElementById('vf2Workcode').disabled = false;
            btn.innerHTML = origBtnHtml;
            btn.disabled = false;
            notFound.style.display = 'flex';
            removeV2Photo(1);
            removeV2Photo(2);
        })
        .getWorkEntry(sessionStorage.getItem('cdf_auth_token'), code);
}

function toggleV2LeftOut() {
    const val = document.getElementById('vf2CompletionStatus').value;
    document.getElementById('vf2LeftOutWrap').style.display = val === 'Incomplete' ? 'flex' : 'none';
}

function clearVerificationV2Form() {
    document.getElementById('vf2Workcode').value = '';
    document.getElementById('vf2NotFound').style.display = 'none';
    document.getElementById('vf2FoundBanner').style.display = 'none';
    document.getElementById('vf2WorkFields').style.display = 'none';

    [
        'vf2DateReceipt', 'vf2WorkName', 'vf2Constituency', 'vf2Scheme', 'vf2ModeTendering',
        'vf2Dept', 'vf2Agency', 'vf2Block', 'vf2Location',
        'vf2AACost', 'vf2AllottedCost', 'vf2Claim',
        'vf2AdminApproval', 'vf2AANoDate', 'vf2PositionTS', 'vf2TSNoDate',
        'vf2CompletionStatus', 'vf2Signboard', 'vf2LeftOut',
        'vf2Quality', 'vf2DateVisit', 'vf2AssistingOfficer', 'vf2Remarks'
    ].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });

    vf2CurrentComponents = [];
    renderV2Components([]);
    document.getElementById('vf2LeftOutWrap').style.display = 'none';

    ['vf2Section2', 'vf2SectionDoc', 'vf2Section3', 'vf2ActionsWrap'].forEach(id => {
        document.getElementById(id).classList.add('vf-locked');
    });
    document.getElementById('vf2WorkDocument').innerHTML = '<span style="color:var(--text-muted);font-weight:400;">N/A</span>';
    document.getElementById('vf2PrintBtn').style.display = 'none';

    removeV2Photo(1);
    removeV2Photo(2);
}

function isV2PlaceholderGif(url) {
    return !url || url.startsWith('data:image/gif;base64,R0lGODlhAQAB') || url === window.location.href;
}

function submitVerificationV2() {
    const workcode = document.getElementById('vf2Workcode').value.trim();
    const requiredFields = [
        { id: 'vf2CompletionStatus', label: 'Whether Completed / Incomplete' },
        { id: 'vf2Signboard', label: 'Signboard Installed' },
        { id: 'vf2Quality', label: 'Condition / Quality of Work' },
        { id: 'vf2DateVisit', label: 'Date of Visit' }
    ];

    if (!workcode || document.getElementById('vf2WorkFields').style.display === 'none') {
        showCustomAlert('Notice', 'Please fetch a valid work using the Workcode first.');
        document.getElementById('vf2Workcode').focus();
        return;
    }

    const compResult = collectV2Components();
    if (!compResult.valid) {
        showCustomAlert('Notice', `Please enter Achieved value for component: ${compResult.missingName}`);
        if (compResult.inputEl) compResult.inputEl.focus();
        return;
    }

    for (const f of requiredFields) {
        if (!document.getElementById(f.id).value.trim()) {
            showCustomAlert('Notice', 'Please fill in: ' + f.label);
            document.getElementById(f.id).focus();
            return;
        }
    }

    if (document.getElementById('vf2CompletionStatus').value === 'Incomplete' &&
        !document.getElementById('vf2LeftOut').value.trim()) {
        showCustomAlert('Notice', 'Please specify the left out items for incomplete work.');
        document.getElementById('vf2LeftOut').focus();
        return;
    }

    const payload = {
        code: workcode,
        worksyear: workcode.split('-').slice(1, -1).join('-'),
        completionStatus: document.getElementById('vf2CompletionStatus').value,
        signboard: document.getElementById('vf2Signboard').value,
        quality: document.getElementById('vf2Quality').value,
        verifyRemarks: document.getElementById('vf2Remarks').value,
        assistingOfficer: document.getElementById('vf2AssistingOfficer').value.trim(), // optional
        leftOut: document.getElementById('vf2LeftOut').value,
        verifyingOfficerName: sessionStorage.getItem('cdf_user_name')
    };

    if (compResult.components !== undefined) {
        payload.components = compResult.components;
    }

    if (payload.completionStatus !== 'Incomplete') {
        payload.leftOut = '';
    }

    const dtVal = document.getElementById('vf2DateVisit').value;
    if (dtVal && dtVal.includes('-')) {
        const p = dtVal.split('-');
        payload.dateVisit = `${p[2]}-${p[1]}-${p[0]}`;
    } else {
        payload.dateVisit = dtVal;
    }

    payload.status = 'In Progress';

    const files = {};
    const img1El = document.getElementById('vf2PhotoImg1');
    const p1 = img1El.src;
    if (img1El.dataset.isNew === 'true' && p1 && p1.startsWith('data:image') && !isV2PlaceholderGif(p1)) {
        files.photo1 = p1;
    } else if (!isV2PlaceholderGif(p1)) {
        files.photo1 = img1El.dataset.driveUrl || p1;
    } else {
        files.photo1 = '';
    }

    const img2El = document.getElementById('vf2PhotoImg2');
    const p2 = img2El.src;
    if (img2El.dataset.isNew === 'true' && p2 && p2.startsWith('data:image') && !isV2PlaceholderGif(p2)) {
        files.photo2 = p2;
    } else if (!isV2PlaceholderGif(p2)) {
        files.photo2 = img2El.dataset.driveUrl || p2;
    } else {
        files.photo2 = '';
    }

    const btn = document.getElementById('vf2SaveBtn');
    const ogText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';
    btn.disabled = true;

    google.script.run
        .withSuccessHandler(function () {
            if (typeof window.clearApiCache === 'function') window.clearApiCache();
            if (compResult.components !== undefined) {
                vf2CurrentComponents = compResult.components;
            }
            btn.innerHTML = ogText;
            btn.disabled = false;
            const toast = document.getElementById('successToast');
            document.getElementById('toastMsg').textContent = `Verification for "${workcode}" saved successfully.`;
            toast.classList.add('show');
            setTimeout(() => toast.classList.remove('show'), 4000);

            document.getElementById('vf2PrintBtn').style.display = 'inline-flex';

            if (worksData.length > 0 && typeof loadWorksData === 'function') {
                loadWorksData();
            }
        })
        .withFailureHandler(function (err) {
            btn.innerHTML = ogText;
            btn.disabled = false;
            showCustomAlert('Alert', 'Failed to save verification: ' + (err.message || err));
        })
        .updateUnifiedRecord(sessionStorage.getItem('cdf_auth_token'), payload, files);
}

function generateV2PDF() {
    const workcode = document.getElementById('vf2Workcode').value.trim();
    if (!workcode) return;

    // 1. General Information
    document.getElementById('pdf2NameOfWork').textContent = document.getElementById('vf2WorkName').value || '—';
    const loc = document.getElementById('vf2Location').value.trim();
    const blk = document.getElementById('vf2Block').value.trim();
    document.getElementById('pdf2Location').textContent = [loc, blk].filter(Boolean).join(', ') || '—';
    document.getElementById('pdf2Scheme').textContent = document.getElementById('vf2Scheme').value.trim() || '—';

    // 2. Financial Details
    document.getElementById('pdf2ApprovedCost').textContent = document.getElementById('vf2AACost').value || '—';
    document.getElementById('pdf2AllottedCost').textContent = document.getElementById('vf2AllottedCost').value || '—';
    document.getElementById('pdf2ClaimCost').textContent = document.getElementById('vf2Claim').value || '—';

    // 3. Codal Formalities
    document.getElementById('pdf2PositionAA').textContent = formatV2SanctionText(
        document.getElementById('vf2AdminApproval').value,
        document.getElementById('vf2AANoDate').value
    );
    document.getElementById('pdf2ModeTendering').textContent = document.getElementById('vf2ModeTendering').value.trim() || '—';
    document.getElementById('pdf2PositionTS').textContent = formatV2SanctionText(
        document.getElementById('vf2PositionTS').value,
        document.getElementById('vf2TSNoDate').value
    );

    // 4.1 Major Components
    const pdfCompBody = document.getElementById('pdf2ComponentsBody');
    pdfCompBody.innerHTML = '';
    const liveCompInputs = document.querySelectorAll('#vf2ComponentsBody .vf2-comp-achieved');

    if (vf2CurrentComponents && vf2CurrentComponents.length > 0) {
        vf2CurrentComponents.forEach((c, idx) => {
            const achievedLive = (liveCompInputs[idx] ? liveCompInputs[idx].value.trim() : (c.achieved || '')) || '—';
            const tr = document.createElement('tr');
            tr.style.pageBreakInside = 'avoid';
            tr.innerHTML = `
                <td style="border: 1px solid #000; padding: 5px 7px; text-align: center; color: #000;">4.1.${idx + 1}</td>
                <td style="border: 1px solid #000; padding: 5px 7px; text-align: left; color: #000;">${escapeV2Html(c.component || '—')}</td>
                <td style="border: 1px solid #000; padding: 5px 7px; text-align: center; color: #000;">${escapeV2Html(formatV2Target(c))}</td>
                <td style="border: 1px solid #000; padding: 5px 7px; text-align: center; color: #000;">${escapeV2Html(achievedLive)}</td>
            `;
            pdfCompBody.appendChild(tr);
        });
    } else {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td style="border: 1px solid #000; padding: 5px 7px; text-align: center; color: #000;">4.1.1</td>
            <td colspan="3" style="border: 1px solid #000; padding: 5px 7px; text-align: center; color: #000;">No components specified</td>
        `;
        pdfCompBody.appendChild(tr);
    }

    // 4.2 - 4.5
    const compStatus = document.getElementById('vf2CompletionStatus').value;
    document.getElementById('pdf2CompletionStatus').textContent = compStatus || '—';
    const leftOut = document.getElementById('vf2LeftOut').value.trim();
    document.getElementById('pdf2LeftOut').textContent = (compStatus === 'Incomplete' && leftOut) ? leftOut : 'Nil';
    document.getElementById('pdf2Signboard').textContent = document.getElementById('vf2Signboard').value || '—';
    document.getElementById('pdf2Quality').textContent = document.getElementById('vf2Quality').value || '—';
    document.getElementById('pdf2Remarks').textContent = document.getElementById('vf2Remarks').value.trim() || '—';

    // Footer
    document.getElementById('pdf2AssistingOfficer').textContent = document.getElementById('vf2AssistingOfficer').value.trim();

    const dvInput = document.getElementById('vf2DateVisit').value; // YYYY-MM-DD
    let formattedDate = '';
    if (dvInput) {
        const parts = dvInput.split('-');
        formattedDate = `${parts[2]} / ${parts[1]} / ${parts[0]}`;
    }
    document.getElementById('pdf2DateVisit').textContent = formattedDate;

    // Photos (scaled proportionally WITHOUT cropping so geo-tag watermarks stay intact)
    const p1 = document.getElementById('vf2PhotoImg1').src;
    const p1El = document.getElementById('pdf2Photo1');
    const p2 = document.getElementById('vf2PhotoImg2').src;
    const p2El = document.getElementById('pdf2Photo2');
    const noPhotos = document.getElementById('pdf2NoPhotos');

    function getBase64Image(url) {
        return new Promise(resolve => {
            if (isV2PlaceholderGif(url)) {
                resolve(null);
                return;
            }
            if (url.startsWith('data:image') || url.startsWith('blob:')) {
                resolve(url);
                return;
            }
            google.script.run
                .withSuccessHandler(b64 => resolve(b64 || url))
                .withFailureHandler(() => resolve(url))
                .getDriveImageBase64(url);
        });
    }

    function processV2To43(dataUrl) {
        return new Promise(resolve => {
            if (!dataUrl || !dataUrl.startsWith('data:image')) {
                resolve(dataUrl);
                return;
            }
            const img = new Image();
            img.onload = () => {
                const targetWidth = 1920;
                const targetHeight = 1440;
                const canvas = document.createElement('canvas');
                canvas.width = targetWidth;
                canvas.height = targetHeight;
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, targetWidth, targetHeight);

                const iw = img.naturalWidth || img.width;
                const ih = img.naturalHeight || img.height;
                const imgRatio = iw / ih;
                const targetRatio = targetWidth / targetHeight;
                let sx = 0, sy = 0, sw = iw, sh = ih;

                if (imgRatio > targetRatio) {
                    sw = ih * targetRatio;
                    sx = (iw - sw) / 2;
                } else {
                    sh = iw / targetRatio;
                    sy = (ih - sh) / 2;
                }

                ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
                resolve(canvas.toDataURL('image/jpeg', 0.88));
            };
            img.onerror = () => resolve(dataUrl);
            img.src = dataUrl;
        });
    }

    const btn = document.getElementById('vf2PrintBtn');
    const ogText = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Generating...';
    btn.disabled = true;

    Promise.all([
        getBase64Image(p1).then(processV2To43),
        getBase64Image(p2).then(processV2To43)
    ]).then(([b64_1, b64_2]) => {
        let hasPhoto = false;

        if (b64_1) {
            p1El.src = b64_1;
            p1El.style.display = 'block';
            hasPhoto = true;
        } else {
            p1El.style.display = 'none';
            p1El.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        }

        if (b64_2) {
            p2El.src = b64_2;
            p2El.style.display = 'block';
            hasPhoto = true;
        } else {
            p2El.style.display = 'none';
            p2El.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        }

        const photoTable = document.getElementById('pdf2PhotoTable');
        if (hasPhoto) {
            noPhotos.style.display = 'none';
            if (photoTable) photoTable.style.display = 'table';
        } else {
            noPhotos.style.display = 'table';
            if (photoTable) photoTable.style.display = 'none';
        }

        const element = document.getElementById('pdf2Template');
        const wrapper = document.getElementById('pdf2TemplateWrapper');
        wrapper.style.left = '0';
        wrapper.style.zIndex = '-9999';

        const filename = `${workcode}_Verification_Report.pdf`;
        const opt = {
            margin: [0.25, 0.25],
            filename: filename,
            image: { type: 'jpeg', quality: 0.98 },
            html2canvas: { scale: 2, useCORS: true, allowTaint: true, scrollX: 0, scrollY: 0, x: 0, y: 0, windowWidth: 750 },
            jsPDF: { unit: 'in', format: 'a4', orientation: 'portrait' }
        };

        const cleanup = () => {
            btn.innerHTML = ogText;
            btn.disabled = false;
            wrapper.style.left = '-9999px';
        };

        if (window.Capacitor && window.Capacitor.isNativePlatform()) {
            html2pdf().set(opt).from(element).output('datauristring').then(function (pdfAsString) {
                const base64Data = pdfAsString.split(',')[1];
                return window.Capacitor.Plugins.Filesystem.writeFile({
                    path: filename,
                    data: base64Data,
                    directory: 'DOCUMENTS'
                });
            }).then(() => {
                showCustomAlert('Success', 'PDF downloaded to your Documents folder.', false, null, 'success');
                cleanup();
            }).catch(err => {
                console.error('PDF V2 generation error', err);
                showCustomAlert('Notice', 'Failed to generate/save PDF natively. Check console for details.', false, null, 'error');
                cleanup();
            });
        } else {
            html2pdf().set(opt).from(element).save().then(cleanup).catch(err => {
                console.error('PDF V2 generation error', err);
                showCustomAlert('Notice', 'Failed to generate PDF. Check console for details.', false, null, 'error');
                cleanup();
            });
        }
    }).catch(err => {
        console.error('PDF V2 Promise chain error', err);
        showCustomAlert('Notice', 'An error occurred while preparing the PDF. Check console for details.', false, null, 'error');
        btn.innerHTML = ogText;
        btn.disabled = false;
        document.getElementById('pdf2TemplateWrapper').style.left = '-9999px';
    });
}

function triggerV2PhotoUpload(n) {
    document.getElementById(`vf2PhotoInput${n}`).click();
}

function handleV2PhotoSelect(event, n) {
    const file = event.target.files[0];
    if (!file) return;

    const processAndSet = (dataUrl) => {
        const imgEl = document.getElementById(`vf2PhotoImg${n}`);
        imgEl.src = dataUrl;
        imgEl.dataset.isNew = 'true';
        if (typeof hideLoader === 'function') hideLoader(`vf2PhotoImg${n}`);
        document.getElementById(`vf2PhotoPreview${n}`).style.display = 'block';
        document.getElementById(`vf2PhotoPlaceholder${n}`).style.display = 'none';
        event.target.value = '';
    };

    if (file.size > 500 * 1024) {
        showCustomAlert('Notice', 'Image size is more than 500KB. Compressing the image...', false, null, 'info');

        const reader = new FileReader();
        reader.onload = e => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const MAX_WIDTH = 1920;
                const MAX_HEIGHT = 1440;
                let width = img.width;
                let height = img.height;

                if (width > height) {
                    if (width > MAX_WIDTH) {
                        height *= MAX_WIDTH / width;
                        width = MAX_WIDTH;
                    }
                } else {
                    if (height > MAX_HEIGHT) {
                        width *= MAX_HEIGHT / height;
                        height = MAX_HEIGHT;
                    }
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                let quality = 0.8;
                let dataUrl = canvas.toDataURL('image/jpeg', quality);

                while (dataUrl.length * 0.75 > 500 * 1024 && quality > 0.1) {
                    quality -= 0.1;
                    dataUrl = canvas.toDataURL('image/jpeg', quality);
                }

                processAndSet(dataUrl);
                setTimeout(closeCustomAlert, 800);
            };
            img.onerror = () => {
                showCustomAlert('Alert', 'Failed to process image.', false, null, 'error');
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    } else {
        const reader = new FileReader();
        reader.onload = e => processAndSet(e.target.result);
        reader.onerror = () => {
            showCustomAlert('Alert', 'Failed to read image.', false, null, 'error');
        };
        reader.readAsDataURL(file);
    }
}

function removeV2Photo(n) {
    const imgEl = document.getElementById(`vf2PhotoImg${n}`);
    if (imgEl) {
        imgEl.onload = null;
        imgEl.onerror = null;
        imgEl.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        delete imgEl.dataset.driveUrl;
        delete imgEl.dataset.isNew;
        if (typeof hideLoader === 'function') hideLoader(`vf2PhotoImg${n}`);
    }
    document.getElementById(`vf2PhotoPreview${n}`).style.display = 'none';
    document.getElementById(`vf2PhotoPlaceholder${n}`).style.display = 'flex';
    const inputEl = document.getElementById(`vf2PhotoInput${n}`);
    if (inputEl) inputEl.value = '';
}
