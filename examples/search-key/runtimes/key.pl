use strict; use warnings; use feature 'unicode_strings';
use Unicode::Normalize qw(NFC NFD); use Unicode::UCD;
print STDERR "Perl $^V Unicode ", Unicode::UCD::UnicodeVersion(), "\n";
while (my $line = <STDIN>) {
  my $s = join '', map { chr hex } split ' ', $line;
  my $d = lc NFD($s); $d =~ s/\x{3c2}/\x{3c3}/g;
  print join('|', map { join ' ', map { sprintf '%x', ord } split // } lc $s, lc NFC($s), NFC(lc $s), NFC($d)), "\n";
}
