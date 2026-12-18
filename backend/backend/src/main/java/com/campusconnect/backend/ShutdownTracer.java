package com.campusconnect.backend;

import java.io.FileWriter;
import java.io.IOException;
import java.io.PrintWriter;
import java.time.Instant;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;

/**
 * A shutdown hook that dumps stacks and environment when the JVM exits.
 * Disabled by default; enable with `dev.tracing.enabled=true` when debugging.
 */
@Component
@ConditionalOnProperty(prefix = "dev.tracing", name = "enabled", havingValue = "true", matchIfMissing = false)
public class ShutdownTracer {
    private static final Logger logger = LoggerFactory.getLogger(ShutdownTracer.class);

    @PostConstruct
    public void init() {
        Runtime.getRuntime().addShutdownHook(new Thread(() -> {
            Instant now = Instant.now();
            logger.warn("Shutdown hook invoked at {}", now);

            // Dump thread stacks to the application log
            Map<Thread, StackTraceElement[]> stacks = Thread.getAllStackTraces();
            StringBuilder sb = new StringBuilder();
            sb.append("--- Shutdown trace at ").append(now).append(" ---\n");
            for (Map.Entry<Thread, StackTraceElement[]> entry : stacks.entrySet()) {
                Thread t = entry.getKey();
                sb.append("Thread: ").append(t.getName()).append(" (id=").append(t.getId()).append(") state=").append(t.getState()).append("\n");
                for (StackTraceElement ste : entry.getValue()) {
                    sb.append("    at ").append(ste.toString()).append("\n");
                }
            }
            logger.warn(sb.toString());

            // Also append to a file for easier inspection
            try (FileWriter fw = new FileWriter("shutdown-trace.txt", true);
                 PrintWriter pw = new PrintWriter(fw)) {
                pw.println(sb.toString());
                pw.println("--- Running tasklist ---");
                try {
                    Process p = Runtime.getRuntime().exec(new String[]{"cmd.exe", "/c", "tasklist /FO CSV"});
                    try (java.io.BufferedReader r = new java.io.BufferedReader(new java.io.InputStreamReader(p.getInputStream()))) {
                        String line;
                        while ((line = r.readLine()) != null) {
                            pw.println(line);
                        }
                    }
                } catch (IOException ex) {
                    pw.println("Failed to run tasklist: " + ex.getMessage());
                }

                pw.println("--- Environment ---");
                for (Map.Entry<String, String> env : System.getenv().entrySet()) {
                    pw.println(env.getKey() + "=" + env.getValue());
                }

                pw.flush();
            } catch (IOException e) {
                logger.error("Failed to write shutdown trace file", e);
            }
        }, "shutdown-tracer"));

        logger.info("ShutdownTracer initialized and registered shutdown hook");
    }
}
