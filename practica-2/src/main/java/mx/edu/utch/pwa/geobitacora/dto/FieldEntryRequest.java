package mx.edu.utch.pwa.geobitacora.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public class FieldEntryRequest {

    @Size(max = 64)
    private String clientUuid;

    @NotBlank(message = "El título es obligatorio")
    @Size(max = 160, message = "El título no debe exceder 160 caracteres")
    private String title;

    @NotBlank(message = "La categoría es obligatoria")
    @Size(max = 60)
    private String category;

    @NotBlank(message = "Las notas de campo son obligatorias")
    @Size(max = 2000, message = "Las notas no deben exceder 2000 caracteres")
    private String notes;

    @NotBlank(message = "El nombre del responsable es obligatorio")
    @Size(max = 100)
    private String authorName;

    private Double latitude;
    private Double longitude;
    private Double accuracyMeters;

    @Size(max = 180)
    private String locationLabel;

    private String photoData;

    @Size(max = 200)
    private String deviceInfo;

    private Instant capturedAt;

    public String getClientUuid() {
        return clientUuid;
    }

    public void setClientUuid(String clientUuid) {
        this.clientUuid = clientUuid;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getAuthorName() {
        return authorName;
    }

    public void setAuthorName(String authorName) {
        this.authorName = authorName;
    }

    public Double getLatitude() {
        return latitude;
    }

    public void setLatitude(Double latitude) {
        this.latitude = latitude;
    }

    public Double getLongitude() {
        return longitude;
    }

    public void setLongitude(Double longitude) {
        this.longitude = longitude;
    }

    public Double getAccuracyMeters() {
        return accuracyMeters;
    }

    public void setAccuracyMeters(Double accuracyMeters) {
        this.accuracyMeters = accuracyMeters;
    }

    public String getLocationLabel() {
        return locationLabel;
    }

    public void setLocationLabel(String locationLabel) {
        this.locationLabel = locationLabel;
    }

    public String getPhotoData() {
        return photoData;
    }

    public void setPhotoData(String photoData) {
        this.photoData = photoData;
    }

    public String getDeviceInfo() {
        return deviceInfo;
    }

    public void setDeviceInfo(String deviceInfo) {
        this.deviceInfo = deviceInfo;
    }

    public Instant getCapturedAt() {
        return capturedAt;
    }

    public void setCapturedAt(Instant capturedAt) {
        this.capturedAt = capturedAt;
    }
}
