package mx.edu.utch.pwa.geobitacora.dto;

import jakarta.validation.constraints.NotBlank;

public class PushSubscriptionRequest {

    @NotBlank(message = "El endpoint de suscripción es obligatorio")
    private String endpoint;

    @NotBlank(message = "La clave p256dh es obligatoria")
    private String p256dh;

    @NotBlank(message = "El secreto auth es obligatorio")
    private String auth;

    private String userAgent;

    public String getEndpoint() {
        return endpoint;
    }

    public void setEndpoint(String endpoint) {
        this.endpoint = endpoint;
    }

    public String getP256dh() {
        return p256dh;
    }

    public void setP256dh(String p256dh) {
        this.p256dh = p256dh;
    }

    public String getAuth() {
        return auth;
    }

    public void setAuth(String auth) {
        this.auth = auth;
    }

    public String getUserAgent() {
        return userAgent;
    }

    public void setUserAgent(String userAgent) {
        this.userAgent = userAgent;
    }
}
