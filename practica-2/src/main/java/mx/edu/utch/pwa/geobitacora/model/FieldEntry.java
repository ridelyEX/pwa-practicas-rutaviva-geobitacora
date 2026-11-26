package mx.edu.utch.pwa.geobitacora.model;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "field_entries", indexes = {
    @Index(name = "idx_field_entries_uuid", columnList = "clientUuid", unique = true),
    @Index(name = "idx_field_entries_category", columnList = "category")
})
public class FieldEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 64)
    private String clientUuid;

    @Column(nullable = false, length = 160)
    private String title;

    @Column(nullable = false, length = 60)
    private String category;

    @Column(nullable = false, length = 2000)
    private String notes;

    @Column(nullable = false, length = 100)
    private String authorName;

    private Double latitude;
    private Double longitude;
    private Double accuracyMeters;

    @Column(length = 180)
    private String locationLabel;

    @Lob
    @Column(columnDefinition = "TEXT")
    private String photoData;

    @Column(length = 200)
    private String deviceInfo;

    @Column(nullable = false)
    private Instant capturedAt;

    @Column(nullable = false)
    private Instant syncedAt;

    @PrePersist
    public void onPrePersist() {
        if (this.capturedAt == null) {
            this.capturedAt = Instant.now();
        }
        if (this.syncedAt == null) {
            this.syncedAt = Instant.now();
        }
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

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

    public Instant getSyncedAt() {
        return syncedAt;
    }

    public void setSyncedAt(Instant syncedAt) {
        this.syncedAt = syncedAt;
    }

    public boolean hasCoordinates() {
        return latitude != null && longitude != null;
    }

    public boolean hasPhoto() {
        return photoData != null && !photoData.isBlank();
    }
}
