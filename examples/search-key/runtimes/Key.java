import java.io.*;
import java.text.Normalizer;
import java.util.*;
import java.util.stream.*;

class Key {
  static String hex(String s) {
    return s.codePoints().mapToObj(Integer::toHexString).collect(Collectors.joining(" "));
  }
  public static void main(String[] args) throws IOException {
    System.err.println("Java " + System.getProperty("java.version"));
    var in = new BufferedReader(new InputStreamReader(System.in));
    var out = new PrintWriter(new BufferedWriter(new OutputStreamWriter(System.out)));
    for (String line; (line = in.readLine()) != null; ) {
      var b = new StringBuilder();
      for (String x : line.split(" ")) b.appendCodePoint(Integer.parseInt(x, 16));
      String s = b.toString();
      String key = Normalizer.normalize(s, Normalizer.Form.NFD).toLowerCase(Locale.ROOT).replace('\u03c2', '\u03c3');
      out.println(String.join("|", hex(s.toLowerCase(Locale.ROOT)),
        hex(Normalizer.normalize(s, Normalizer.Form.NFC).toLowerCase(Locale.ROOT)),
        hex(Normalizer.normalize(s.toLowerCase(Locale.ROOT), Normalizer.Form.NFC)),
        hex(Normalizer.normalize(key, Normalizer.Form.NFC))));
    }
    out.flush();
  }
}
