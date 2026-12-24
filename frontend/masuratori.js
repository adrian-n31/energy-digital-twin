$(document).ready(function () {
    var apiUrl = "http://localhost:8080/api";

    loadMetersForFilter();
    loadReadings();

    function addEmptyRow(tbody, colSpan, message) {
        var tr = $("<tr></tr>");
        var td = $("<td></td>").attr("colspan", colSpan).text(message);
        tr.append(td);
        tbody.append(tr);
    }

    function addCell(tr, value) {
        var text = "-";
        if (value !== null && value !== undefined && value !== "") {
            text = value;
        }
        tr.append($("<td></td>").text(text));
    }

    function loadMetersForFilter() {
        var filterSelect = $("#filterMeter");

        filterSelect.empty();
        filterSelect.append($("<option></option>").val("").text("Toate contoarele"));

        $.ajax({
            url: apiUrl + "/meters/active",
            method: "GET",
            dataType: "json",

            success: function (meters) {
                for (var i = 0; i < meters.length; i++) {
                    var m = meters[i];
                    var buildingName = "-";
                    if (m.building && m.building.buildingId) {
                        buildingName = m.building.buildingId;
                    }

                    var label = m.id + " - " + buildingName;
                    filterSelect.append($("<option></option>").val(m.id).text(label));
                }
            },

            error: function (xhr) {
                console.log("Eroare la incarcarea contoarelor:", xhr.status);
                $("#status").text("Eroare la conectarea cu backend-ul (http://localhost:8080). Verifica daca PostgreSQL si Spring Boot sunt pornite.");
            }
        });
    }

    function loadReadings() {
        var tbody = $("#readingsBody");
        var meterId = $("#filterMeter").val();
        var url = apiUrl + "/readings";

        if (meterId !== "") {
            url = url + "?meterId=" + meterId;
        }

        tbody.empty();

        $.ajax({
            url: url,
            method: "GET",
            dataType: "json",

            success: function (readings) {
                $("#status").text("");

                if (readings.length === 0) {
                    addEmptyRow(tbody, 6, "Nu exista masuratori pentru selectia curenta.");
                    return;
                }

                for (var i = 0; i < readings.length; i++) {
                    var r = readings[i];
                    var meterIdText = "-";
                    var buildingName = "-";

                    if (r.meter) {
                        meterIdText = r.meter.id;
                        if (r.meter.building && r.meter.building.buildingId) {
                            buildingName = r.meter.building.buildingId;
                        }
                    }

                    var tsText = "-";
                    if (r.timestamp) {
                        tsText = r.timestamp.replace("T", " ");
                    }

                    var kwhText = "-";
                    if (r.consumptionKwh !== null && r.consumptionKwh !== undefined) {
                        kwhText = Number(r.consumptionKwh).toFixed(2);
                    }

                    var receivedText = "-";
                    if (r.receivedAt) {
                        receivedText = r.receivedAt.replace("T", " ").slice(0, 19);
                    }

                    var tr = $("<tr></tr>");
                    addCell(tr, r.id);
                    addCell(tr, meterIdText);
                    addCell(tr, buildingName);
                    addCell(tr, tsText);
                    addCell(tr, kwhText);
                    addCell(tr, receivedText);
                    tbody.append(tr);
                }
            },

            error: function (xhr) {
                console.log("Eroare la incarcarea masuratorilor:", xhr.status);
                $("#status").text("Eroare la incarcarea masuratorilor din backend.");
            }
        });
    }

    $("#filterMeter").on("change", function () {
        loadReadings();
    });

    $("#reloadBtn").on("click", function () {
        loadReadings();
    });
});