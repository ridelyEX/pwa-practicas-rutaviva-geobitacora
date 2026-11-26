package mx.edu.utch.pwa.geobitacora.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public class SyncBatchRequest {

    @NotNull
    @Valid
    private List<FieldEntryRequest> entries;

    public List<FieldEntryRequest> getEntries() {
        return entries;
    }

    public void setEntries(List<FieldEntryRequest> entries) {
        this.entries = entries;
    }
}
