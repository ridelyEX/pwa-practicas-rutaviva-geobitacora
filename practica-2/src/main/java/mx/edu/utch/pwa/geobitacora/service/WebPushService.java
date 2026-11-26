package mx.edu.utch.pwa.geobitacora.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import mx.edu.utch.pwa.geobitacora.dto.PushSubscriptionRequest;
import mx.edu.utch.pwa.geobitacora.model.PushSubscriptionEntity;
import mx.edu.utch.pwa.geobitacora.repository.PushSubscriptionRepository;
import nl.martijndwars.webpush.Notification;
import nl.martijndwars.webpush.PushService;
import org.apache.http.HttpResponse;
import org.bouncycastle.jce.ECNamedCurveTable;
import org.bouncycastle.jce.interfaces.ECPrivateKey;
import org.bouncycastle.jce.interfaces.ECPublicKey;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Security;
import java.util.*;

@Service
public class WebPushService {

    private static final Logger log = LoggerFactory.getLogger(WebPushService.class);

    private final PushSubscriptionRepository subscriptionRepository;
    private final ObjectMapper objectMapper;

    @Value("${app.push.vapid-public-key:}")
    private String configuredPublicKey;

    @Value("${app.push.vapid-private-key:}")
    private String configuredPrivateKey;

    @Value("${app.push.vapid-subject:mailto:contacto@geobitacora.local}")
    private String vapidSubject;

    private String vapidPublicKey;
    private PushService pushService;
    private boolean ephemeralKeys;

    public WebPushService(PushSubscriptionRepository subscriptionRepository, ObjectMapper objectMapper) {
        this.subscriptionRepository = subscriptionRepository;
        this.objectMapper = objectMapper;
    }

    @PostConstruct
    public void init() {
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }

        try {
            String pubKey = configuredPublicKey;
            String privKey = configuredPrivateKey;

            if (pubKey == null || pubKey.isBlank() || privKey == null || privKey.isBlank()) {
                KeyPairGenerator kpg = KeyPairGenerator.getInstance("EC", BouncyCastleProvider.PROVIDER_NAME);
                kpg.initialize(ECNamedCurveTable.getParameterSpec("prime256v1"));
                KeyPair pair = kpg.generateKeyPair();

                byte[] pubUncompressed = ((ECPublicKey) pair.getPublic()).getQ().getEncoded(false);
                byte[] privRaw = toFixed32Bytes(((ECPrivateKey) pair.getPrivate()).getD().toByteArray());

                pubKey = Base64.getUrlEncoder().withoutPadding().encodeToString(pubUncompressed);
                privKey = Base64.getUrlEncoder().withoutPadding().encodeToString(privRaw);
                this.ephemeralKeys = true;
                log.info("Claves VAPID generadas dinámicamente para esta sesión. Para producción define VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY.");
            } else {
                this.ephemeralKeys = false;
            }

            this.vapidPublicKey = pubKey;
            this.pushService = new PushService(pubKey, privKey, vapidSubject);
        } catch (Exception ex) {
            log.error("Error inicializando WebPushService: {}", ex.getMessage(), ex);
        }
    }

    private byte[] toFixed32Bytes(byte[] src) {
        byte[] result = new byte[32];
        if (src.length == 32) {
            return src;
        }
        if (src.length > 32) {
            System.arraycopy(src, src.length - 32, result, 0, 32);
        } else {
            System.arraycopy(src, 0, result, 32 - src.length, src.length);
        }
        return result;
    }

    public String getPublicKey() {
        return vapidPublicKey;
    }

    public boolean isEphemeralKeys() {
        return ephemeralKeys;
    }

    public long countSubscriptions() {
        return subscriptionRepository.count();
    }

    @Transactional
    public PushSubscriptionEntity subscribe(PushSubscriptionRequest request) {
        Optional<PushSubscriptionEntity> existing = subscriptionRepository.findByEndpoint(request.getEndpoint());
        PushSubscriptionEntity entity = existing.orElseGet(PushSubscriptionEntity::new);
        entity.setEndpoint(request.getEndpoint());
        entity.setP256dh(request.getP256dh());
        entity.setAuth(request.getAuth());
        entity.setUserAgent(request.getUserAgent());
        return subscriptionRepository.save(entity);
    }

    @Transactional
    public void unsubscribe(String endpoint) {
        subscriptionRepository.deleteByEndpoint(endpoint);
    }

    public Map<String, Object> broadcastNotification(String title, String body, String url) {
        List<PushSubscriptionEntity> subscriptions = subscriptionRepository.findAll();
        int sent = 0;
        int failed = 0;

        if (pushService == null || subscriptions.isEmpty()) {
            return Map.of(
                    "totalSubscribers", subscriptions.size(),
                    "sent", 0,
                    "failed", 0
            );
        }

        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("title", title);
            payload.put("body", body);
            payload.put("url", url != null ? url : "/");
            payload.put("timestamp", System.currentTimeMillis());

            byte[] payloadBytes = objectMapper.writeValueAsString(payload).getBytes(StandardCharsets.UTF_8);

            for (PushSubscriptionEntity sub : subscriptions) {
                try {
                    Notification notification = new Notification(
                            sub.getEndpoint(),
                            sub.getP256dh(),
                            sub.getAuth(),
                            payloadBytes
                    );
                    HttpResponse response = pushService.send(notification);
                    int status = response.getStatusLine().getStatusCode();
                    if (status >= 200 && status < 300) {
                        sent++;
                    } else if (status == 404 || status == 410) {
                        subscriptionRepository.delete(sub);
                        failed++;
                    } else {
                        log.warn("Push endpoint respondió HTTP {}: {}", status, sub.getEndpoint());
                        failed++;
                    }
                } catch (Exception ex) {
                    log.warn("No se pudo entregar Push a {}: {}", sub.getEndpoint(), ex.getMessage());
                    failed++;
                }
            }
        } catch (Exception ex) {
            log.error("Error serializando payload Web Push: {}", ex.getMessage());
        }

        return Map.of(
                "totalSubscribers", subscriptions.size(),
                "sent", sent,
                "failed", failed
        );
    }
}
