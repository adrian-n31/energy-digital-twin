$(function () {
    const API_BASE = 'http://localhost:8080/api';
    const EXPECTED_READINGS_2016 = 8784;

    const state = {
        rawBuildings: [],
        sortKey: 'totalKwh',
        sortDir: 'desc',
        topTotalChart: null,
        topIntensityChart: null
    };

    const fmtInt = new Intl.NumberFormat('ro-RO', { maximumFractionDigits: 0 });
    const fmtDec = new Intl.NumberFormat('ro-RO', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    const fmtTiny = new Intl.NumberFormat('ro-RO', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 4
    });

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function formatNum(value, formatter = fmtDec) {
        if (value === null || value === undefined || Number.isNaN(Number(value))) {
            return '-';
        }
        return formatter.format(Number(value));
    }

    function formatMinKwh(value) {
        if (value === null || value === undefined || Number.isNaN(Number(value))) {
            return '-';
        }
        const num = Number(value);
        return (num > 0 && num < 0.1) ? fmtTiny.format(num) : fmtDec.format(num);
    }

    function formatTimestamp(isoString) {
        if (!isoString) return '-';
        const d = new Date(isoString);
        if (Number.isNaN(d.getTime())) return isoString;
        return d.toLocaleString('ro-RO', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    }

    function computeMedian(values) {
        if (!values.length) return null;
        const sorted = [...values].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        return sorted.length % 2 === 0
            ? (sorted[mid - 1] + sorted[mid]) / 2
            : sorted[mid];
    }

    function isIncomplete(b) {
        return (b.readingsCount ?? 0) < EXPECTED_READINGS_2016;
    }

    function hasSpikeAnomaly(b) {
        return b.avgKwh > 0 && b.maxKwh > b.avgKwh * 10;
    }

    function hasNearZeroAnomaly(b) {
        return b.minKwh !== null && b.minKwh !== undefined && b.minKwh >= 0 && b.minKwh < 0.1;
    }

    function meterUrl(meterId) {
        return `masuratori.html?meterId=${encodeURIComponent(meterId)}`;
    }

    function loadBuildings() {
        const site = $('#siteFilter').val();
        const url = site
            ? `${API_BASE}/analytics/buildings?site=${encodeURIComponent(site)}`
            : `${API_BASE}/analytics/buildings`;

        $('#status').text('');
        $('#dataMeta').text(`Se incarca ${site ? 'site-ul ' + site : 'toate site-urile'}...`);

        $.getJSON(url)
            .done(function (data) {
                if (!Array.isArray(data)) {
                    state.rawBuildings = [];
                    renderAll();
                    $('#status').text('Raspuns invalid: API-ul nu a returnat o lista de cladiri.');
                    return;
                }

                state.rawBuildings = data;
                populateTypeFilter(data);
                updateMeta(data, site);
                renderAll();
            })
            .fail(function (jqXHR) {
                state.rawBuildings = [];
                renderAll();
                $('#dataMeta').text('Nu s-au putut incarca datele.');
                const code = jqXHR.status ? `HTTP ${jqXHR.status}` : 'eroare retea';
                $('#status').text(`Eroare la incarcarea datelor (${code}). Verifica daca backend-ul ruleaza pe localhost:8080.`);
            });
    }

    function populateTypeFilter(buildings) {
        const $typeFilter = $('#typeFilter');
        const current = $typeFilter.val();
        const types = [...new Set(buildings.map(b => b.buildingType).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b, 'ro'));

        $typeFilter.empty().append('<option value="">Toate tipurile</option>');
        types.forEach(function (type) {
            $typeFilter.append($('<option>').val(type).text(type));
        });

        if (types.includes(current)) {
            $typeFilter.val(current);
        }
    }

    function updateMeta(buildings, site) {
        if (!buildings.length) {
            $('#dataMeta').text('Nicio cladire returnata.');
            return;
        }

        const latestTs = buildings
            .map(b => b.lastTimestamp)
            .filter(Boolean)
            .sort()
            .pop();

        const scopeLabel = site ? `Site: ${site}` : 'Toate site-urile (Bear, Hog, Robin)';
        $('#dataMeta').text(`${scopeLabel} | ${buildings.length} cladiri | Ultima citire: ${formatTimestamp(latestTs)}`);
    }

    function getFilteredAndSorted() {
        const selectedType = $('#typeFilter').val();
        const query = ($('#searchInput').val() || '').trim().toLowerCase();
        const onlyIncomplete = $('#incompleteOnly').is(':checked');

        const filtered = state.rawBuildings.filter(function (b) {
            if (selectedType && b.buildingType !== selectedType) return false;
            if (onlyIncomplete && !isIncomplete(b)) return false;
            if (query) {
                const haystack = `${b.buildingId ?? ''} ${b.buildingType ?? ''} ${b.siteId ?? ''}`.toLowerCase();
                if (!haystack.includes(query)) return false;
            }
            return true;
        });

        const key = state.sortKey;
        const dir = state.sortDir === 'asc' ? 1 : -1;

        filtered.sort(function (a, b) {
            const va = a[key];
            const vb = b[key];
            const aMissing = va === null || va === undefined || (typeof va === 'number' && Number.isNaN(va));
            const bMissing = vb === null || vb === undefined || (typeof vb === 'number' && Number.isNaN(vb));

            if (aMissing && bMissing) return 0;
            if (aMissing) return 1;
            if (bMissing) return -1;

            if (typeof va === 'string' || typeof vb === 'string') {
                return String(va).localeCompare(String(vb), 'ro') * dir;
            }
            return (va - vb) * dir;
        });

        return filtered;
    }

    function renderAll() {
        const buildings = getFilteredAndSorted();
        renderKpis(buildings);
        renderCharts(buildings);
        renderTable(buildings);
        updateSortIndicators();
    }

    function renderKpis(buildings) {
        if (!buildings.length) {
            $('#kpiCount').text('0');
            $('#kpiCountSub').text(`din ${state.rawBuildings.length} incarcate`);
            $('#kpiTotalKwh').text('-');
            $('#kpiTotalSub').text('-');
            $('#kpiAvgIntensity').text('-');
            $('#kpiMedianIntensity').text('Mediana: -');
            $('#kpiIncomplete').text('-');
            $('#kpiAnomalies').text('-');
            return;
        }

        const totalKwh = buildings.reduce((sum, b) => sum + (Number(b.totalKwh) || 0), 0);
        const totalArea = buildings.reduce((sum, b) => sum + (Number(b.floorArea) || 0), 0);
        const validIntensities = buildings
            .map(b => Number(b.intensityKwhM2))
            .filter(v => !Number.isNaN(v) && v > 0);

        const avgIntensity = validIntensities.length
            ? validIntensities.reduce((sum, v) => sum + v, 0) / validIntensities.length
            : null;
        const medianIntensity = computeMedian(validIntensities);

        const incompleteCount = buildings.filter(isIncomplete).length;
        const majorGapsCount = buildings.filter(b => (b.readingsCount ?? 0) < 8700).length;
        const spikesCount = buildings.filter(hasSpikeAnomaly).length;
        const nearZeroCount = buildings.filter(hasNearZeroAnomaly).length;

        $('#kpiCount').text(fmtInt.format(buildings.length));
        $('#kpiCountSub').text(`${fmtInt.format(totalArea)} mp total`);

        if (totalKwh >= 1_000_000) {
            $('#kpiTotalKwh').text(`${fmtDec.format(totalKwh / 1000)} MWh`);
            $('#kpiTotalSub').text(`${fmtInt.format(totalKwh)} kWh`);
        } else {
            $('#kpiTotalKwh').text(`${fmtInt.format(totalKwh)} kWh`);
            $('#kpiTotalSub').text('Suma filtrata');
        }

        $('#kpiAvgIntensity').text(avgIntensity !== null ? fmtDec.format(avgIntensity) : '-');
        $('#kpiMedianIntensity').text(`Mediana: ${medianIntensity !== null ? fmtDec.format(medianIntensity) : '-'} kWh/mp`);

        $('#kpiIncomplete').text(`${incompleteCount} incomplete`);
        $('#kpiAnomalies').text(`${majorGapsCount} (<8700), ${spikesCount} varfuri, ${nearZeroCount} min <0,1`);
    }

    function buildChart(canvasId, items, valueKey, color, hoverColor, label, useLogScale) {
        const ctx = document.getElementById(canvasId).getContext('2d');
        const labels = items.map(b => b.buildingId);
        const values = items.map(b => Number(b[valueKey]));

        return new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: label,
                    data: values,
                    backgroundColor: color,
                    hoverBackgroundColor: hoverColor,
                    borderRadius: 0
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                onClick: function (_event, elements) {
                    if (!elements.length) return;
                    const selected = items[elements[0].index];
                    if (selected && selected.meterId != null) {
                        window.location.href = meterUrl(selected.meterId);
                    }
                },
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        cornerRadius: 0,
                        backgroundColor: '#222',
                        callbacks: {
                            label: function (context) {
                                const b = items[context.dataIndex];
                                return `${fmtDec.format(context.parsed.x)} (${b.buildingType ?? '-'}, meter #${b.meterId})`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        type: useLogScale ? 'logarithmic' : 'linear',
                        beginAtZero: !useLogScale,
                        grid: { color: '#e6e6e6' },
                        ticks: {
                            color: '#444',
                            font: { family: 'Arial, sans-serif', size: 11 },
                            callback: function (val) {
                                const n = Number(val);
                                if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
                                if (n >= 1_000) { 
                                    const k = n / 1_000; 
                                    return `${Number.isInteger(k) ? k.toFixed(0) : k.toFixed(1)}k`; 
                                }
                                return Number.isInteger(n) ? n : n.toFixed(1);
                            }
                        }
                    },
                    y: {
                        grid: { display: false },
                        ticks: {
                            color: '#222',
                            font: { family: 'Arial, sans-serif', size: 11 }
                        }
                    }
                }
            }
        });
    }

    function renderCharts(buildings) {
        if (state.topTotalChart) {
            state.topTotalChart.destroy();
            state.topTotalChart = null;
        }
        if (state.topIntensityChart) {
            state.topIntensityChart.destroy();
            state.topIntensityChart = null;
        }

        const topTotal = [...buildings]
            .filter(b => b.totalKwh != null && Number(b.totalKwh) > 0)
            .sort((a, b) => Number(b.totalKwh) - Number(a.totalKwh))
            .slice(0, 10);

        const topIntensity = [...buildings]
            .filter(b => b.intensityKwhM2 != null && Number(b.intensityKwhM2) > 0)
            .sort((a, b) => Number(b.intensityKwhM2) - Number(a.intensityKwhM2))
            .slice(0, 10);

        if (topTotal.length) {
            state.topTotalChart = buildChart(
                'topTotalChart',
                topTotal,
                'totalKwh',
                '#555555',
                '#222222',
                'Consum total (kWh)',
                false
            );
        }

        if (topIntensity.length) {
            state.topIntensityChart = buildChart(
                'topIntensityChart',
                topIntensity,
                'intensityKwhM2',
                '#777777',
                '#333333',
                'Intensitate (kWh/mp)',
                $('#logScaleToggle').is(':checked')
            );
        }
    }

    function renderReadingsCell(count) {
        const num = Number(count ?? 0);
        const missing = EXPECTED_READINGS_2016 - num;

        if (missing <= 0) {
            return `<td class="num" title="Complet 2016">${fmtInt.format(num)}</td>`;
        }
        if (num >= 8700) {
            return `<td class="num gap-minor" title="${missing} citiri lipsa">${fmtInt.format(num)}</td>`;
        }
        return `<td class="num gap-major" title="${missing} citiri lipsa">${fmtInt.format(num)}</td>`;
    }

    function renderTable(buildings) {
        $('#tableCount').text(`${buildings.length} inregistrari`);
        const $body = $('#buildingsTableBody');

        if (!buildings.length) {
            $body.html('<tr><td colspan="10" class="empty-cell">Nicio cladire nu corespunde filtrelor curente.</td></tr>');
            return;
        }

        const rows = buildings.map(function (b) {
            const flags = [];
            if (hasSpikeAnomaly(b)) flags.push('<span class="flag" title="Varf > 10x media orara">varf</span>');
            if (hasNearZeroAnomaly(b)) flags.push('<span class="flag" title="Minim < 0,1 kWh">min~0</span>');

            const linkHtml = b.meterId != null
                ? `<a href="${meterUrl(b.meterId)}">${escapeHtml(b.buildingId)}</a>`
                : escapeHtml(b.buildingId);

            const euiHtml = b.eui !== null && b.eui !== undefined
                ? formatNum(b.eui, fmtDec)
                : '<span class="muted">-</span>';

            return `
                <tr title="ID: ${escapeHtml(b.id)} | Meter ID: ${escapeHtml(b.meterId)} | Ultimul consum: ${formatNum(b.lastConsumptionKwh)} kWh">
                    <td>${linkHtml}${flags.join('')}</td>
                    <td>${escapeHtml(b.siteId)}</td>
                    <td class="type-cell" title="${escapeHtml(b.buildingType)}">${escapeHtml(b.buildingType)}</td>
                    <td class="num">${formatNum(b.floorArea, fmtInt)}</td>
                    <td class="num">${formatNum(b.totalKwh, fmtInt)}</td>
                    <td class="num">${formatNum(b.avgKwh, fmtDec)}</td>
                    <td class="num" title="Min: ${formatMinKwh(b.minKwh)} kWh">${formatNum(b.maxKwh, fmtDec)}</td>
                    <td class="num"><strong>${formatNum(b.intensityKwhM2, fmtDec)}</strong></td>
                    <td class="num">${euiHtml}</td>
                    ${renderReadingsCell(b.readingsCount)}
                </tr>
            `;
        }).join('');

        $body.html(rows);
    }

    function updateSortIndicators() {
        const $headers = $('.analytics-table th[data-sort]');
        $headers.removeClass('sort-asc sort-desc');
        $headers.filter(`[data-sort="${state.sortKey}"]`).addClass(`sort-${state.sortDir}`);

        const expectedVal = `${state.sortKey}:${state.sortDir}`;
        if ($(`#sortSelect option[value="${expectedVal}"]`).length) {
            $('#sortSelect').val(expectedVal);
        }
    }

    $('#sortSelect').val('totalKwh:desc');

    $('#siteFilter').on('change', loadBuildings);
    $('#reloadBtn').on('click', loadBuildings);
    $('#typeFilter').on('change', renderAll);
    $('#searchInput').on('input', renderAll);
    $('#incompleteOnly').on('change', renderAll);
    $('#logScaleToggle').on('change', renderAll);

    $('#sortSelect').on('change', function () {
        const parts = $(this).val().split(':');
        state.sortKey = parts[0];
        state.sortDir = parts[1];
        renderAll();
    });

    $('.analytics-table th[data-sort]').on('click', function () {
        const key = $(this).data('sort');
        if (state.sortKey === key) {
            state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc';
        } else {
            state.sortKey = key;
            state.sortDir = ['buildingId', 'siteId', 'buildingType', 'readingsCount'].includes(key)
                ? 'asc'
                : 'desc';
        }
        renderAll();
    });

    loadBuildings();
});