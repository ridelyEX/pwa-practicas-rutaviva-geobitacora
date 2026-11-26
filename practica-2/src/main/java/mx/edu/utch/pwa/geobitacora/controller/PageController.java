package mx.edu.utch.pwa.geobitacora.controller;

import mx.edu.utch.pwa.geobitacora.model.FieldEntry;
import mx.edu.utch.pwa.geobitacora.service.FieldEntryService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Controller
public class PageController {

    private final FieldEntryService entryService;

    public PageController(FieldEntryService entryService) {
        this.entryService = entryService;
    }

    @GetMapping("/")
    public String home(@RequestParam(required = false) String category, Model model) {
        List<FieldEntry> entries = entryService.findAll(category);
        model.addAttribute("entries", entries);
        model.addAttribute("stats", entryService.getStats());
        model.addAttribute("activeCategory", category == null || category.isBlank() ? "Todas" : category);
        model.addAttribute("categories", List.of("Todas", "Flora", "Fauna", "Geología", "Hidrología", "Incidencia", "Observación"));
        return "index";
    }

    @GetMapping("/entry/{id}")
    public String entryDetail(@PathVariable Long id, Model model) {
        FieldEntry entry = entryService.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Registro no encontrado"));
        model.addAttribute("entry", entry);
        return "entry-detail";
    }

    @GetMapping("/offline")
    public String offlinePage() {
        return "offline";
    }
}
