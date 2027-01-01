use std::io::{self, BufRead, BufWriter, Write};
use unicode_normalization::UnicodeNormalization;

fn hex(s: &str) -> String {
    s.chars().map(|c| format!("{:x}", c as u32)).collect::<Vec<_>>().join(" ")
}

fn main() {
    eprintln!("Rust Unicode {:?}, unicode-normalization {:?}", char::UNICODE_VERSION, unicode_normalization::UNICODE_VERSION);
    let mut out = BufWriter::new(io::stdout());
    for line in io::stdin().lock().lines() {
        let s: String = line.unwrap().split(' ').map(|x| char::from_u32(u32::from_str_radix(x, 16).unwrap()).unwrap()).collect();
        let composed: String = s.nfc().collect();
        let split: String = s.nfd().collect();
        let key: String = split.to_lowercase().replace('\u{3c2}', "\u{3c3}").nfc().collect();
        let lowered: String = s.to_lowercase().nfc().collect();
        writeln!(out, "{}|{}|{}|{}", hex(&s.to_lowercase()), hex(&composed.to_lowercase()), hex(&lowered), hex(&key)).unwrap();
    }
}
