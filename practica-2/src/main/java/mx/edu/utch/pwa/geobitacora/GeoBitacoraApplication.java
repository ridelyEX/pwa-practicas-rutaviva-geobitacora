package mx.edu.utch.pwa.geobitacora;

import mx.edu.utch.pwa.geobitacora.model.FieldEntry;
import mx.edu.utch.pwa.geobitacora.repository.FieldEntryRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

@SpringBootApplication
public class GeoBitacoraApplication {

    public static void main(String[] args) {
        SpringApplication.run(GeoBitacoraApplication.class, args);
    }

    @Bean
    CommandLineRunner seedInitialEntries(FieldEntryRepository repository) {
        return args -> {
            if (repository.count() > 0) {
                return;
            }

            Instant now = Instant.now();

            FieldEntry e1 = new FieldEntry();
            e1.setClientUuid("seed-entry-001");
            e1.setTitle("Avistamiento de pino ponderosa en ladera norte");
            e1.setCategory("Flora");
            e1.setNotes("Ejemplares maduros con buena densidad de copa y sin signos de plaga descortezadora. Humedad de suelo moderada.");
            e1.setAuthorName("Equipo de Campo A");
            e1.setLatitude(28.6353);
            e1.setLongitude(-106.0889);
            e1.setAccuracyMeters(12.5);
            e1.setLocationLabel("Sierra Nombre de Dios, Chihuahua");
            e1.setDeviceInfo("Seed inicial del servidor");
            e1.setCapturedAt(now.minus(18, ChronoUnit.HOURS));
            e1.setSyncedAt(now.minus(18, ChronoUnit.HOURS));

            FieldEntry e2 = new FieldEntry();
            e2.setClientUuid("seed-entry-002");
            e2.setTitle("Medición de caudal en arroyo temporal");
            e2.setCategory("Hidrología");
            e2.setNotes("Agua clara con arrastre mínimo de sedimentos después de lluvia ligera. pH estimado en rango neutro.");
            e2.setAuthorName("Ing. Valeria Mendoza");
            e2.setLatitude(27.7521);
            e2.setLongitude(-107.6347);
            e2.setAccuracyMeters(8.0);
            e2.setLocationLabel("Sector Creel — Cuenca Alta");
            e2.setDeviceInfo("Seed inicial del servidor");
            e2.setCapturedAt(now.minus(8, ChronoUnit.HOURS));
            e2.setSyncedAt(now.minus(8, ChronoUnit.HOURS));

            FieldEntry e3 = new FieldEntry();
            e3.setClientUuid("seed-entry-003");
            e3.setTitle("Afloramiento de roca volcánica fracturada");
            e3.setCategory("Geología");
            e3.setNotes("Se documentan fracturas verticales en talud cercano al sendero principal; se recomienda señalización preventiva.");
            e3.setAuthorName("Carlos Ramírez");
            e3.setLatitude(28.6420);
            e3.setLongitude(-106.1475);
            e3.setAccuracyMeters(15.2);
            e3.setLocationLabel("Parque El Reliz — Sendero Este");
            e3.setDeviceInfo("Seed inicial del servidor");
            e3.setCapturedAt(now.minus(2, ChronoUnit.HOURS));
            e3.setSyncedAt(now.minus(2, ChronoUnit.HOURS));

            repository.save(e1);
            repository.save(e2);
            repository.save(e3);
        };
    }
}
