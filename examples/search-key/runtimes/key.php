<?php
fwrite(STDERR, 'PHP ' . PHP_VERSION . ' ICU ' . INTL_ICU_VERSION . "\n");
$hex = fn($s) => implode(' ', array_map(fn($c) => dechex(mb_ord($c, 'UTF-8')), mb_str_split($s, 1, 'UTF-8')));
while (($line = fgets(STDIN)) !== false) {
  $s = implode('', array_map(fn($x) => mb_chr(hexdec($x), 'UTF-8'), explode(' ', trim($line))));
  $d = str_replace("\u{3c2}", "\u{3c3}", mb_strtolower(Normalizer::normalize($s, Normalizer::FORM_D), 'UTF-8'));
  echo implode('|', array_map($hex, [mb_strtolower($s, 'UTF-8'),
    mb_strtolower(Normalizer::normalize($s, Normalizer::FORM_C), 'UTF-8'),
    Normalizer::normalize(mb_strtolower($s, 'UTF-8'), Normalizer::FORM_C),
    Normalizer::normalize($d, Normalizer::FORM_C)])), "\n";
}
