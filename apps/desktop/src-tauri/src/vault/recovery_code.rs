const ALPHABET: &[u8; 32] = b"0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const GROUP_SIZE: usize = 4;
const GROUP_COUNT: usize = 6;
pub const RECOVERY_CODE_LENGTH: usize = GROUP_SIZE * GROUP_COUNT;

/// Builds a code such as `K3F9-0M2X-…` from random bytes. The alphabet has exactly 32
/// symbols, so masking each byte to five bits keeps the distribution uniform.
pub fn format_from_random(random: &[u8; RECOVERY_CODE_LENGTH]) -> String {
    let mut code = String::with_capacity(RECOVERY_CODE_LENGTH + GROUP_COUNT - 1);
    for (index, byte) in random.iter().enumerate() {
        if index > 0 && index % GROUP_SIZE == 0 {
            code.push('-');
        }
        code.push(ALPHABET[(byte & 0x1f) as usize] as char);
    }
    code
}

/// Canonical form used for key derivation: no separators or spaces, upper case, and the
/// look-alike letters of Crockford base32 folded (`O`→`0`, `I`/`L`→`1`).
/// Returns `None` when the text is not a well-formed recovery code.
pub fn normalize(text: &str) -> Option<String> {
    let normalized: String = text
        .chars()
        .filter(|character| !character.is_whitespace() && *character != '-')
        .map(|character| match character.to_ascii_uppercase() {
            'O' => '0',
            'I' | 'L' => '1',
            other => other,
        })
        .collect();
    let is_well_formed = normalized.len() == RECOVERY_CODE_LENGTH
        && normalized.bytes().all(|byte| ALPHABET.contains(&byte));
    is_well_formed.then_some(normalized)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_group_the_code_in_blocks_of_four_when_formatting() {
        let code = format_from_random(&[0u8; RECOVERY_CODE_LENGTH]);

        assert_eq!(code, "0000-0000-0000-0000-0000-0000");
    }

    #[test]
    fn should_ignore_separators_and_case_when_normalizing() {
        let normalized = normalize("abcd-efgh jkmn-pqrs-tvwx-yz01");

        assert_eq!(normalized.as_deref(), Some("ABCDEFGHJKMNPQRSTVWXYZ01"));
    }

    #[test]
    fn should_fold_look_alike_letters_when_normalizing() {
        let normalized = normalize("OOOO-IIII-LLLL-0000-1111-0101");

        assert_eq!(normalized.as_deref(), Some("000011111111000011110101"));
    }

    #[test]
    fn should_reject_wrong_length_or_symbols_when_normalizing() {
        assert_eq!(normalize("ABCD-EFGH"), None);
        assert_eq!(normalize("ABCD-EFGH-JKMN-PQRS-TVWX-YZ0U"), None);
    }
}
