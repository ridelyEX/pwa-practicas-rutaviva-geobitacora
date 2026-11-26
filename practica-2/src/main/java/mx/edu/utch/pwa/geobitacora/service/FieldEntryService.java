package mx.edu.utch.pwa.geobitacora.service;

import mx.edu.utch.pwa.geobitacora.dto.FieldEntryRequest;
import mx.edu.utch.pwa.geobitacora.model.FieldEntry;
import mx.edu.utch.pwa.geobitacora.repository.FieldEntryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class FieldEntryService {

    private final FieldEntryRepository repository;
    private final WebPushService webPushService;

    public FieldEntryService(FieldEntryRepository repository, WebPushService webPushService) {
        this.repository = repository;
        this.webPushService = webPushService;
    }

    public List<FieldEntry> findAll(String category) {
        if (category != null && !category.isBlank() && !"Todas".equalsIgnoreCase(category)) {
            return repository.findByCategoryIgnoreCaseOrderByCapturedAtDesc(category.trim());
        }
        return repository.findAllByOrderByCapturedAtDesc();
    }

    public Optional<FieldEntry> findById(Long id) {
        return repository.findById(id);
    }

    @Transactional
    public FieldEntry createOrUpdateByUuid(FieldEntryRequest req, boolean notifyPush) {
        String uuid = (req.getClientUuid() != null && !req.getClientUuid().isBlank())
                ? req.getClientUuid().trim()
                : UUID.randomUUID().toString();

        Optional<FieldEntry> existing = repository.findByClientUuid(uuid);
        if (existing.isPresent()) {
            return existing.get();
        }

        FieldEntry entry = new FieldEntry();
        entry.setClientUuid(uuid);
        entry.setTitle(req.getTitle().trim());
        entry.setCategory(req.getCategory().trim());
        entry.setNotes(req.getNotes().trim());
        entry.setAuthorName(req.getAuthorName().trim());
        entry.setLatitude(req.getLatitude());
        entry.setLongitude(req.getLongitude());
        entry.setAccuracyMeters(req.getAccuracyMeters());
        entry.setLocationLabel(req.getLocationLabel() != null ? req.getLocationLabel().trim() : null);

        if (req.getPhotoData() != null && req.getPhotoData().startsWith("data:image/")) {
            entry.setPhotoData(req.getPhotoData());
        }

        entry.setDeviceInfo(req.getDeviceInfo());
        entry.setCapturedAt(req.getCapturedAt() != null ? req.getCapturedAt() : Instant.now());
        entry.setSyncedAt(Instant.now());

        FieldEntry saved = repository.save(entry);

        if (notifyPush) {
            webPushService.broadcastNotification(
                    "Nuevo registro en GeoBitácora",
                    saved.getTitle() + " (" + saved.getCategory() + ") — por " + saved.getAuthorName(),
                    "/entry/" + saved.getId()
            );
        }

        return saved;
    }

    @Transactional
    public Map<String, Object> syncBatch(List<FieldEntryRequest> requests) {
        List<FieldEntry> syncedEntries = new ArrayList<>();
        int newlyCreated = 0;

        for (FieldEntryRequest req : requests) {
            String uuid = (req.getClientUuid() != null && !req.getClientUuid().isBlank())
                    ? req.getClientUuid().trim()
                    : UUID.randomUUID().toString();
            boolean existed = repository.findByClientUuid(uuid).isPresent();
            req.setClientUuid(uuid);
            FieldEntry saved = createOrUpdateByUuid(req, false);
            syncedEntries.add(saved);
            if (!existed) {
                newlyCreated++;
            }
        }

        if (newlyCreated > 0) {
            webPushService.broadcastNotification(
                    "Sincronización offline completada",
                    "Se sincronizaron " + newlyCreated + " registro(s) de campo con el servidor.",
                    "/"
            );
        }

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("processed", syncedEntries.size());
        response.put("created", newlyCreated);
        response.put("entries", syncedEntries);
        return response;
    }

    @Transactional
    public boolean deleteById(Long id) {
        if (!repository.existsById(id)) {
            return false;
        }
        repository.deleteById(id);
        return true;
    }

    public Map<String, Object> getStats() {
        long total = repository.count();
        long withPhotos = repository.countByPhotoDataIsNotNull();
        long withGps = repository.countByLatitudeIsNotNullAndLongitudeIsNotNull();
        long pushSubscribers = webPushService.countSubscriptions();

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalEntries", total);
        stats.put("entriesWithPhoto", withPhotos);
        stats.put("entriesWithGps", withGps);
        stats.put("pushSubscribers", pushSubscribers);
        return stats;
    }
}
