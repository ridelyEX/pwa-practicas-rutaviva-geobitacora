package mx.edu.utch.pwa.geobitacora.controller;

import jakarta.validation.Valid;
import mx.edu.utch.pwa.geobitacora.dto.FieldEntryRequest;
import mx.edu.utch.pwa.geobitacora.dto.SyncBatchRequest;
import mx.edu.utch.pwa.geobitacora.model.FieldEntry;
import mx.edu.utch.pwa.geobitacora.service.FieldEntryService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class FieldEntryApiController {

    private final FieldEntryService entryService;

    public FieldEntryApiController(FieldEntryService entryService) {
        this.entryService = entryService;
    }

    @GetMapping("/entries")
    public List<FieldEntry> listEntries(@RequestParam(required = false) String category) {
        return entryService.findAll(category);
    }

    @GetMapping("/entries/{id}")
    public ResponseEntity<FieldEntry> getEntry(@PathVariable Long id) {
        return entryService.findById(id)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/entries")
    public ResponseEntity<FieldEntry> createEntry(@Valid @RequestBody FieldEntryRequest request) {
        FieldEntry created = entryService.createOrUpdateByUuid(request, true);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PostMapping("/entries/sync")
    public ResponseEntity<Map<String, Object>> syncOfflineEntries(@Valid @RequestBody SyncBatchRequest batchRequest) {
        Map<String, Object> result = entryService.syncBatch(batchRequest.getEntries());
        return ResponseEntity.ok(result);
    }

    @DeleteMapping("/entries/{id}")
    public ResponseEntity<Void> deleteEntry(@PathVariable Long id) {
        return entryService.deleteById(id)
                ? ResponseEntity.noContent().build()
                : ResponseEntity.notFound().build();
    }

    @GetMapping("/stats")
    public Map<String, Object> stats() {
        return entryService.getStats();
    }
}
