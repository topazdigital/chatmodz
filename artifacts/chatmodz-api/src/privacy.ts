// Hides private contact details in chat text before an operator can read it.
// The stored message keeps the original words. Only the operator view is masked,
// so history is covered too, without a database change.

export const PRIVATE_MASK = "***"

const MASK = PRIVATE_MASK

// name@site.com, name (at) site (dot) com, name at site dot com
const EMAIL_PATTERN =
  /[A-Za-z0-9._%+-]+\s*(?:@|\(\s*at\s*\)|\[\s*at\s*\]|\{\s*at\s*\}|\s+at\s+)\s*[A-Za-z0-9-]+(?:\s*(?:\.|\(\s*dot\s*\)|\[\s*dot\s*\]|\{\s*dot\s*\}|\s+dot\s+)\s*[A-Za-z]{2,})+/gi

// Any full link, with or without a scheme
const URL_PATTERN = /\b(?:https?:\/\/|ftp:\/\/|www\.)[^\s<>"'`]+/gi

// Bare domains such as wa.me/254712345678, instagram.com/jane, chatmodz.com
const TLDS =
  "com|net|org|info|biz|name|pro|mobi|website|space|store|shop|online|site|live|link|page|email|mail|social|club|top|xyz|icu|fun|ly|gg|tk|tv|cc|me|co|ke|ug|tz|rw|et|ng|za|uk|us|ca|io|ai|app|dev|ru|cn|in|de|fr|es|it|nl|pt|pl|se|no|dk|fi|ch|at|be|ie|au|nz|ae|sa|tr|br|mx|ar|id|my|sg|ph|th|vn|jp|kr|hk"
const DOMAIN_PATTERN = new RegExp(`\\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+(?:${TLDS})\\b(?:\\/[^\\s<>"'\`]*)?`, "gi")

// @handle anywhere in a sentence
const HANDLE_PATTERN = /(^|[\s.,;:!?(\[{<"'«“])@([A-Za-z0-9_][A-Za-z0-9_.]{1,30})/g

const STOP_WORDS = "is|was|and|the|to|my|me|you|your|it|of|on|in|at|for|not|no|now|so|but|with|please|here|there|as|by|be|do|did|if|we|our|they|them|he|she|his|her|this|that|any|all|very|too|good|fine|ok|okay"
const PLATFORMS =
  "whats?app|telegram|insta(?:gram)?|ig|snap(?:chat)?|tiktok|tt|facebook|fb|messenger|skype|viber|signal|discord|kik|twitter|linkedin|onlyfans|tumblr|badoo|tinder|bumble|wechat|imo|zoom"

// "my telegram is jane_doe", "insta: jane254", "WhatsApp number 0712..."
const SOCIAL_PATTERN = new RegExp(
  `\\b(${PLATFORMS})\\b\\s*(?:is|:|=|-|–|number|no\\.?|handle|username|user ?name|user|id|account|name|page)\\s*@?((?!(?:${STOP_WORDS})\\b)[A-Za-z0-9_][A-Za-z0-9_.\\-]{1,40})`,
  "gi",
)

// A platform name directly followed by a handle that carries a digit: "snap jane254"
const SOCIAL_HANDLE_PATTERN = new RegExp(`\\b(${PLATFORMS})\\b\\s*@?([A-Za-z_][A-Za-z0-9_.\\-]*\\d[A-Za-z0-9_.\\-]*)`, "gi")

// Street addresses and PO boxes with a house number
const ADDRESS_PATTERN =
  /\b(?:p\.?\s?o\.?\s+box\s*\d+|\d{1,5}[a-z]?(?:\s+[A-Za-z][A-Za-z.'-]*){1,4}\s+(?:street|st|road|rd|avenue|ave|lane|ln|drive|dr|close|court|ct|place|pl|way|estate|apartment|apt|flat|floor|block|building|bldg)\b\.?)/gi

// Address parts without a house number: "Country kenya. City Nairobi. Street kawangware"
const PLACE_WORD = "street|st\\.?|road|rd\\.?|avenue|ave\\.?|lane|drive|city|town|village|country|county|estate|building|apartment|apt|floor|house|plot|district|sub-?county|residence|address|location|postal|zip"
const PLACE_WORD_PATTERN = new RegExp(`\\b(${PLACE_WORD})\\b\\s*[:\\-–=]?\\s*([A-Za-z][A-Za-z'’\\-]*(?:\\s+[A-Za-z][A-Za-z'’\\-]*){0,4})`, "gi")
const PLACE_WORD_COUNT = new RegExp(`\\b(?:${PLACE_WORD})\\b`, "gi")

// "Official name Lydia kwamboka ogendi", "full name is ...", "my real name ..."
const NAME_PATTERN =
  /\b(?:official|real|full|my)\s+name\s*(?:is|:|-|–)?\s*([A-Za-z][A-Za-z'’-]+(?:\s+[A-Za-z][A-Za-z'’-]+){0,3})/gi

// "I'm Lydia ogendi, 35 years old" - a self-introduction before a comma, "and" or a number
const SELF_NAME_PATTERN = /\bI(?:'m|’m| am)\s+([A-Z][a-z]+(?:\s+[A-Za-z][a-z]+){1,2})(?=\s*[,.]|\s+and\b|\s+\d)/g

// Digits, or words for digits, in any spacing: +254 712 345 678, 0712-345-678,
// "zero seven one two three four five six" and mixed forms.
const DIGIT_WORDS = "zero|oh|one|two|three|four|five|six|seven|eight|nine"
const PHONE_PATTERN = new RegExp(`\\(?\\+?(?:(?:\\d|${DIGIT_WORDS})[\\s().\\/-]{0,3}){6,}\\)?`, "gi")
const DIGIT_WORD_PATTERN = new RegExp(DIGIT_WORDS, "gi")
const DATE_PATTERN = /^\+?\s*\d{1,4}[\/.\-]\d{1,2}[\/.\-]\d{1,4}\s*$/

function countNumberDigits(value: string) {
  const digits = (value.match(/\d/g) || []).length
  const words = (value.match(DIGIT_WORD_PATTERN) || []).length
  return digits + words
}

function isPrivateNumber(value: string) {
  if (DATE_PATTERN.test(value)) return false
  return countNumberDigits(value) >= 7
}

// Contact details and addresses: hidden always, and refused in operator replies.
function maskContacts(value: string): string {
  let text = value
  text = text.replace(EMAIL_PATTERN, MASK)
  text = text.replace(URL_PATTERN, MASK)
  text = text.replace(DOMAIN_PATTERN, MASK)
  text = text.replace(HANDLE_PATTERN, (_match, lead) => `${lead || ""}${MASK}`)
  text = text.replace(SOCIAL_PATTERN, (_match, platform) => `${platform} ${MASK}`)
  text = text.replace(SOCIAL_HANDLE_PATTERN, (_match, platform) => `${platform} ${MASK}`)
  text = text.replace(ADDRESS_PATTERN, MASK)
  text = text.replace(PHONE_PATTERN, (match) => {
    if (!isPrivateNumber(match)) return match
    const trailingSpace = /\s*$/.exec(match)?.[0] || ""
    return `${MASK}${trailingSpace}`
  })
  return text
}

// Places and real names: hidden in the operator view only.
function maskPlacesAndNames(value: string): string {
  let text = value
  const placeWords = text.match(PLACE_WORD_COUNT) || []
  if (placeWords.length >= 2) {
    text = text.replace(PLACE_WORD_PATTERN, (_match, word) => `${word} ${MASK}`)
  }
  text = text.replace(NAME_PATTERN, (_match) => `name ${MASK}`)
  text = text.replace(SELF_NAME_PATTERN, (_match) => `I am ${MASK}`)
  return text
}

export function maskPrivateDetails(value: string): string {
  if (!value) return value
  return maskPlacesAndNames(maskContacts(String(value)))
}

export function containsPrivateDetails(value: string): boolean {
  if (!value) return false
  return maskContacts(String(value)) !== value
}
