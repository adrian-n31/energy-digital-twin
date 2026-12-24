$(document).ready(function () {
    var apiUrl = "http://localhost:8080/api";

    loadBuildings();
    loadMeters();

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

    function loadBuildings() {
        var tbody = $("#buildingsBody");
        tbody.empty();

        $.ajax({
            url: apiUrl + "/buildings",
            method: "GET",
            dataType: "json",

            success: function (buildings) {
                $("#status").text("");

                if (buildings.length === 0) {
                    addEmptyRow(tbody, 5, "Nu exista cladiri in baza de date.");
                    return;
                }

                for (var i = 0; i < buildings.length; i++) {
                    var b = buildings[i];
                    var tr = $("<tr></tr>");
                    addCell(tr, b.id);
                    addCell(tr, b.buildingId);
                    addCell(tr, b.buildingType);
                    addCell(tr, b.floorArea);
                    addCell(tr, b.eui);
                    tbody.append(tr);
                }
            },

            error: function (xhr) {
                console.log("Eroare la incarcarea cladirilor:", xhr.status);
                $("#status").text("Eroare la conectarea cu backend-ul (http://localhost:8080). Verifica daca PostgreSQL si Spring Boot sunt pornite.");
            }
        });
    }

    function loadMeters() {
        var tbody = $("#metersBody");
        tbody.empty();

        $.ajax({
            url: apiUrl + "/meters/active",
            method: "GET",
            dataType: "json",

            success: function (meters) {
                if (meters.length === 0) {
                    addEmptyRow(tbody, 4, "Nu exista contoare active.");
                    return;
                }

                for (var i = 0; i < meters.length; i++) {
                    var m = meters[i];
                    var buildingName = "-";
                    if (m.building && m.building.buildingId) {
                        buildingName = m.building.buildingId;
                    }

                    var tr = $("<tr></tr>");
                    addCell(tr, m.id);
                    addCell(tr, buildingName);
                    addCell(tr, m.meterType);
                    addCell(tr, m.isActive ? "Da" : "Nu");
                    tbody.append(tr);
                }
            },

            error: function (xhr) {
                console.log("Eroare la incarcarea contoarelor:", xhr.status);
                $("#status").text("Eroare la incarcarea contoarelor active.");
            }
        });
    }
});