package com.campusconnect.backend;

import java.io.BufferedReader;
import java.io.FileWriter;
import java.io.InputStreamReader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.DisposableBean;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * This snapshotter is useful during debugging but can be noisy and may interfere
 * with development runs. It is disabled by default and only enabled when
 * `dev.tracing.enabled=true` is set in the environment or application properties.
 */
@Component
@ConditionalOnProperty(prefix = "dev.tracing", name = "enabled", havingValue = "true", matchIfMissing = false)
public class ProcessSnapshotter implements InitializingBean, DisposableBean {
    private static final Logger log = LoggerFactory.getLogger(ProcessSnapshotter.class);

    private final ScheduledExecutorService scheduler = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread t = new Thread(r, "process-snapshotter");
        t.setDaemon(true);
        return t;
    });

    private final Path out = Path.of("target", "process-snapshots.log");
    private volatile boolean started = false;

    @Override
    public void afterPropertiesSet() throws Exception {
        try {
            if (!Files.exists(out.getParent())) Files.createDirectories(out.getParent());
            // ensure the file exists so we can append immediately
            if (!Files.exists(out)) Files.createFile(out);
        } catch (Exception e) {
            log.warn("Could not create snapshot directory/file: {}", e.getMessage());
        }
        // write an immediate snapshot synchronously so we capture state at startup
        try { dumpSnapshot(); } catch (Exception e) { log.warn("Initial snapshot failed: {}", e.getMessage()); }
        // snapshot every 2 seconds during testing to increase chance of capturing the culprit
        scheduler.scheduleAtFixedRate(this::dumpSnapshot, 0, 2, TimeUnit.SECONDS);
        started = true;
        log.info("ProcessSnapshotter started and will write snapshots to {}", out.toAbsolutePath());
    }
    private void dumpSnapshot() {
        try (FileWriter fw = new FileWriter(out.toFile(), true)) {
            String ts = DateTimeFormatter.ISO_INSTANT.format(Instant.now());
            fw.write("--- snapshot at " + ts + " ---\n");

            // write whoami
            try {
                Process p = new ProcessBuilder("cmd", "/c", "whoami").start();
                try (BufferedReader br = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
                    String line;
                    while ((line = br.readLine()) != null) fw.write(line + "\n");
                }
            } catch (Exception e) { fw.write("whoami failed: " + e.getMessage() + "\n"); }

            // write tasklist
            try {
                Process p = new ProcessBuilder("cmd", "/c", "tasklist /FO CSV").start();
                try (BufferedReader br = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
                    String line;
                    while ((line = br.readLine()) != null) fw.write(line + "\n");
                }
            } catch (Exception e) { fw.write("tasklist failed: " + e.getMessage() + "\n"); }

            fw.write("\n");
            fw.flush();
        } catch (Exception e) {
            log.warn("Failed to write process snapshot: {}", e.getMessage());
        }
    }

    @Override
    public void destroy() throws Exception {
        if (!started) return;
        try {
            scheduler.shutdownNow();
        } catch (Exception e) {
            // ignore
        }
        log.info("ProcessSnapshotter stopped");
    }
}
