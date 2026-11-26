package mx.edu.utch.pwa.geobitacora.repository;

import mx.edu.utch.pwa.geobitacora.model.FieldEntry;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface FieldEntryRepository extends JpaRepository<FieldEntry, Long> {

    List<FieldEntry> findAllByOrderByCapturedAtDesc();

    List<FieldEntry> findByCategoryIgnoreCaseOrderByCapturedAtDesc(String category);

    Optional<FieldEntry> findByClientUuid(String clientUuid);

    long countByPhotoDataIsNotNull();

    long countByLatitudeIsNotNullAndLongitudeIsNotNull();
}
