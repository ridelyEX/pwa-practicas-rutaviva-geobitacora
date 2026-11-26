package mx.edu.utch.pwa.geobitacora.controller;

import jakarta.validation.Valid;
import mx.edu.utch.pwa.geobitacora.dto.PushSubscriptionRequest;
import mx.edu.utch.pwa.geobitacora.service.WebPushService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/push")
public class PushApiController {

    private final WebPushService webPushService;

    public PushApiController(WebPushService webPushService) {
        this.webPushService = webPushService;
    }

    @GetMapping("/public-key")
    public Map<String, Object> getPublicKey() {
        return Map.of(
                "publicKey", webPushService.getPublicKey(),
                "ephemeral", webPushService.isEphemeralKeys(),
                "subscribers", webPushService.countSubscriptions()
        );
    }

    @PostMapping("/subscribe")
    public ResponseEntity<Map<String, Object>> subscribe(@Valid @RequestBody PushSubscriptionRequest request) {
        webPushService.subscribe(request);
        return ResponseEntity.ok(Map.of(
                "status", "subscribed",
                "subscribers", webPushService.countSubscriptions()
        ));
    }

    @DeleteMapping("/unsubscribe")
    public ResponseEntity<Map<String, Object>> unsubscribe(@RequestParam String endpoint) {
        webPushService.unsubscribe(endpoint);
        return ResponseEntity.ok(Map.of(
                "status", "unsubscribed",
                "subscribers", webPushService.countSubscriptions()
        ));
    }

    @PostMapping("/test")
    public ResponseEntity<Map<String, Object>> sendTestPush(@RequestBody(required = false) Map<String, String> body) {
        String title = body != null && body.get("title") != null
                ? body.get("title")
                : "Alerta de GeoBitácora";
        String message = body != null && body.get("body") != null
                ? body.get("body")
                : "Notificación Push verificada correctamente desde Spring Boot.";

        Map<String, Object> result = webPushService.broadcastNotification(title, message, "/");
        return ResponseEntity.ok(result);
    }
}
