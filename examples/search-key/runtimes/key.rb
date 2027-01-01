warn "Ruby #{RUBY_VERSION} Unicode #{RbConfig::CONFIG['UNICODE_VERSION']}"
STDIN.each_line do |line|
  s = line.split.map(&:hex).pack('U*')
  keys = [s.downcase, s.unicode_normalize(:nfc).downcase, s.downcase.unicode_normalize(:nfc),
          s.unicode_normalize(:nfd).downcase.gsub("\u03c2", "\u03c3").unicode_normalize(:nfc)]
  puts keys.map { |k| k.codepoints.map { |c| c.to_s(16) }.join(' ') }.join('|')
end
