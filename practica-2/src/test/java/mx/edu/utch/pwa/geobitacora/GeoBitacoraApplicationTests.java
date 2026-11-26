package mx.edu.utch.pwa.geobitacora;

import com.fasterxml.jackson.databind.ObjectMapper;
import mx.edu.utch.pwa.geobitacora.dto.FieldEntryRequest;
import mx.edu.utch.pwa.geobitacora.dto.PushSubscriptionRequest;
import mx.edu.utch.pwa.geobitacora.dto.SyncBatchRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:geobitacora_test;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
class GeoBitacoraApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Test
    void ssrHomePageRendersDatabaseEntriesAndSecurityHeaders() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith(MediaType.TEXT_HTML))
                .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                .andExpect(header().string("X-Frame-Options", "DENY"))
                .andExpect(content().string(containsString("GeoBitácora")))
                .andExpect(content().string(containsString("Avistamiento de pino ponderosa")));
    }

    @Test
    void offlineFallbackPageAndServiceWorkerAreServedProperly() throws Exception {
        mockMvc.perform(get("/offline"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("MODO SIN CONEXIÓN")));

        mockMvc.perform(get("/sw.js"))
                .andExpect(status().isOk())
                .andExpect(header().string("Service-Worker-Allowed", "/"))
                .andExpect(header().string("Cache-Control", containsString("no-cache")));
    }

    @Test
    void statsAndEntryDetailSsrAndDeleteWork() throws Exception {
        mockMvc.perform(get("/api/stats"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalEntries", greaterThanOrEqualTo(3)))
                .andExpect(jsonPath("$.entriesWithGps", greaterThanOrEqualTo(3)));

        FieldEntryRequest req = new FieldEntryRequest();
        req.setTitle("Registro temporal para verificar detalle y borrado");
        req.setCategory("Fauna");
        req.setNotes("Huellas recientes cerca del arroyo.");
        req.setAuthorName("Inspector QA");

        String responseBody = mockMvc.perform(post("/api/entries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andReturn()
                .getResponse()
                .getContentAsString();

        long createdId = objectMapper.readTree(responseBody).get("id").asLong();

        mockMvc.perform(get("/entry/" + createdId))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("Registro temporal para verificar detalle y borrado")));

        mockMvc.perform(delete("/api/entries/" + createdId))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/entries/" + createdId))
                .andExpect(status().isNotFound());
    }

    @Test
    void createEntryAndIdempotentOfflineSyncWorkCorrectly() throws Exception {
        String clientUuid = "test-uuid-" + UUID.randomUUID();

        FieldEntryRequest req = new FieldEntryRequest();
        req.setClientUuid(clientUuid);
        req.setTitle("Muestreo de suelo en estación beta");
        req.setCategory("Geología");
        req.setNotes("Textura franco-arenosa con presencia de cuarzo.");
        req.setAuthorName("Equipo Pruebas");
        req.setLatitude(28.6329);
        req.setLongitude(-106.0691);
        req.setAccuracyMeters(9.4);
        req.setLocationLabel("Campus UTCH");
        req.setPhotoData("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO7Z0s0AAAAASUVORK5CYII=");

        // 1. Creación directa vía REST
        mockMvc.perform(post("/api/entries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(req)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.clientUuid").value(clientUuid))
                .andExpect(jsonPath("$.latitude").value(28.6329));

        // 2. Reenvío del mismo UUID vía /api/entries/sync debe ser idempotente (0 nuevos creados)
        SyncBatchRequest batch = new SyncBatchRequest();
        batch.setEntries(List.of(req));

        mockMvc.perform(post("/api/entries/sync")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(batch)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.processed").value(1))
                .andExpect(jsonPath("$.created").value(0));
    }

    @Test
    void pushEndpointsExposeVapidKeyAndPersistSubscription() throws Exception {
        mockMvc.perform(get("/api/push/public-key"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publicKey", not(emptyOrNullString())));

        PushSubscriptionRequest sub = new PushSubscriptionRequest();
        sub.setEndpoint("https://fcm.googleapis.com/fcm/send/example-test-endpoint");
        sub.setP256dh("BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U");
        sub.setAuth("8eDyX_uCN0XRhSbY5IcN_g");
        sub.setUserAgent("JUnit-Test-Client");

        mockMvc.perform(post("/api/push/subscribe")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(sub)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("subscribed"))
                .andExpect(jsonPath("$.subscribers", greaterThanOrEqualTo(1)));
    }

    @Test
    void validationRejectsInvalidEntry() throws Exception {
        FieldEntryRequest invalid = new FieldEntryRequest();
        invalid.setTitle("");
        invalid.setCategory("");
        invalid.setNotes("");
        invalid.setAuthorName("");

        mockMvc.perform(post("/api/entries")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(invalid)))
                .andExpect(status().isBadRequest());
    }
}
