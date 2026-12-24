import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

public class Win11Server {
    public static void main(String[] args) throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress(8080), 0);

        // Route 1: Serve HTML, CSS, and JS files
        server.createContext("/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            String fileName = path.equals("/") ? "index.html" : path.substring(1);
            Path filePath = Path.of(fileName);

            if (!Files.exists(filePath) || fileName.endsWith(".java")) {
                exchange.sendResponseHeaders(404, 0);
                exchange.getResponseBody().close();
                return;
            }

            String contentType = "text/plain; charset=UTF-8";
            if (fileName.endsWith(".html")) contentType = "text/html; charset=UTF-8";
            else if (fileName.endsWith(".css")) contentType = "text/css; charset=UTF-8";
            else if (fileName.endsWith(".js")) contentType = "application/javascript; charset=UTF-8";

            byte[] data = Files.readAllBytes(filePath);
            exchange.getResponseHeaders().add("Content-Type", contentType);
            exchange.sendResponseHeaders(200, data.length);
            try (OutputStream os = exchange.getResponseBody()) {
                os.write(data);
            }
        });

        // Route 2: Save or Load Notepad text
        server.createContext("/api/note", exchange -> {
            Path noteFile = Path.of("note.txt");
            if ("POST".equalsIgnoreCase(exchange.getRequestMethod())) {
                String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
                Files.writeString(noteFile, body);
                exchange.sendResponseHeaders(200, 0);
                exchange.getResponseBody().close();
            } else {
                String content = Files.exists(noteFile) ? Files.readString(noteFile) : "";
                byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(200, bytes.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(bytes);
                }
            }
        });

        server.start();
        System.out.println("Windows 11 WebOS running at http://localhost:8080");
    }
}
