import type { Skill } from "../types";

/**
 * Sample content for the outline: two skills from the preview of 8 December
 * 2026. Every question here is a draft that the academic reviewer has not signed off, and
 * the Buddy's short questions (buddyAsk) are drafts written for this outline.
 * None of it may be shown to a real child. The approved course replaces this
 * file in H8.
 */
export const EQUIVALENT_FRACTIONS: NonNullable<Skill["content"]> = {
  "lesson": {
    "goal": "Recognise and make fractions that name the same share of a whole.",
    "before": "A fraction counts equal parts. First check that the pieces are equal and the wholes are the same size.",
    "idea": "You can split each piece into smaller equal pieces and still have the same share. Multiply the top and bottom numbers by the same number to show that share in a new way.",
    "example": "A strip has 3 equal parts and 2 are shaded. Split each third in half. Now 4 of 6 parts are shaded. The amount shaded is still 2/3, so 2/3 = 4/6.",
    "picture": "fraction"
  },
  "startHint": "Compare the size of the shaded share, or look for the same multiplication above and below the fraction bar.",
  "earlierSkill": "Equal Parts and the Same Whole",
  "askYourChild": "I cut a pizza into 4 equal slices and eat 2. You cut the same size pizza into 8 and eat 4. Who ate more?",
  "canAsk": { "english": "Why do both numbers change?", "hinglish": "Dono number kyun badalte hain?" },
  "questions": [
    {
      "id": "P5-FRAC-01",
      "step": "start",
      "prompt": "A square has four pieces. Three pieces have the same size, and one is bigger. Why can you not call each piece one fourth?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "The pieces are not all equal"
        },
        {
          "id": "B",
          "text": "A whole may have only two pieces"
        },
        {
          "id": "C",
          "text": "Only triangles have fourths"
        },
        {
          "id": "D",
          "text": "You must count the colours first"
        }
      ],
      "answer": "A",
      "working": "Fourths are four equal parts of the same whole."
    },
    {
      "id": "P5-FRAC-02",
      "step": "start",
      "prompt": "Reva folds the same rectangle to show 1/2. Then she halves both parts and shades the original region again. What fraction is shaded after the second fold?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "1/4"
        },
        {
          "id": "B",
          "text": "3/4"
        },
        {
          "id": "C",
          "text": "2/4"
        },
        {
          "id": "D",
          "text": "1/8"
        }
      ],
      "answer": "C",
      "working": "The original half now contains two of the four equal pieces."
    },
    {
      "id": "P5-FRAC-03",
      "step": "practise",
      "prompt": "Are 1/2 and 2/4 equivalent?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "Yes"
        },
        {
          "id": "B",
          "text": "No"
        },
        {
          "id": "C",
          "text": "Only if the wholes differ"
        },
        {
          "id": "D",
          "text": "Cannot be checked"
        }
      ],
      "answer": "A",
      "working": "Multiplying both terms of 1/2 by 2 gives 2/4, the same fraction.",
      "wrongNotes": {
        "B": "A piece gets smaller when it is split, but you count twice as many pieces.",
        "C": "Use equal-sized wholes to compare actual amounts.",
        "D": "Start by checking whether both numbers changed by the same factor."
      },
      "buddyAsk": {
        "ask": "Cut a roti into 2 equal pieces and take 1. Now cut both pieces in half. How many of the small pieces are yours?",
        "options": [
          {
            "text": "1",
            "right": false,
            "reply": "You took one big piece. When it was cut in half, it became two small ones."
          },
          {
            "text": "2",
            "right": true,
            "reply": "Yes. You have 2 of the 4 small pieces, and it is the same roti you had before."
          }
        ]
      }
    },
    {
      "id": "P5-FRAC-04",
      "step": "practise",
      "prompt": "Which change produces a fraction equal to 3/5?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "Add 2 to the top and bottom"
        },
        {
          "id": "B",
          "text": "Multiply the top by 3 only"
        },
        {
          "id": "C",
          "text": "Multiply the bottom by 3 only"
        },
        {
          "id": "D",
          "text": "Multiply both numbers by 3"
        }
      ],
      "answer": "D",
      "working": "The same factor gives (3 × 3)/(5 × 3) = 9/15.",
      "hint": "Every fifth is split into three parts. How many parts now make the whole?",
      "wrongNotes": {
        "A": "Adding equally does not preserve the share. Try splitting each fifth into the same number of pieces.",
        "B": "If each marked part splits, each part of the whole splits too.",
        "C": "Splitting every part changes the number of shaded pieces as well."
      },
      "buddyAsk": {
        "ask": "If every piece is cut into 3, what happens to the number of pieces in the whole?",
        "options": [
          {
            "text": "It becomes 3 times as many",
            "right": true,
            "reply": "Yes. So the bottom number grows 3 times. What must happen to the pieces you took?"
          },
          {
            "text": "It stays the same",
            "right": false,
            "reply": "Try it with one strip of 5. After cutting each piece into 3, count them all."
          }
        ]
      }
    },
    {
      "id": "P5-FRAC-05",
      "step": "practise",
      "prompt": "Six of the eight counters in a bag are blue. Write the fraction that is blue in simplest form.",
      "kind": "fraction",
      "answer": "3/4",
      "simplest": true,
      "working": "6/8 becomes 3/4 when both numbers are divided by 2.",
      "hint": "Find a number that divides 6 and 8 exactly.",
      "buddyAsk": {
        "ask": "Which number divides both 6 and 8 exactly?",
        "options": [
          {
            "text": "3",
            "right": false,
            "reply": "3 goes into 6, but not into 8. Look for one that goes into both."
          },
          {
            "text": "2",
            "right": true,
            "reply": "Yes. Divide the top and the bottom by it."
          }
        ]
      }
    },
    {
      "id": "P5-FRAC-06",
      "step": "apply",
      "prompt": "Dev eats 1/2 of a small roti. Ali eats 2/4 of a larger roti. What can you conclude?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "They ate equal amounts"
        },
        {
          "id": "B",
          "text": "They ate equal fractions, and Ali ate more roti"
        },
        {
          "id": "C",
          "text": "Dev ate the larger fraction"
        },
        {
          "id": "D",
          "text": "Ali ate twice as much roti exactly"
        }
      ],
      "answer": "B",
      "working": "The fractions match. A half of the larger whole is a larger amount.",
      "buddyAsk": {
        "ask": "Half of a big melon and half of a small lemon. Is the amount the same?",
        "options": [
          {
            "text": "Yes",
            "right": false,
            "reply": "The fraction is the same, but picture them on a plate. Which half fills it more?"
          },
          {
            "text": "No",
            "right": true,
            "reply": "Right. The same fraction of a bigger whole is a bigger amount."
          }
        ]
      }
    },
    {
      "id": "P5-FRAC-07",
      "step": "fix",
      "prompt": "On one number line from 0 to 1, A is 2/3 of the way along. The line is then marked in ninths. Which mark is already at A?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "2/9"
        },
        {
          "id": "B",
          "text": "3/9"
        },
        {
          "id": "C",
          "text": "8/9"
        },
        {
          "id": "D",
          "text": "6/9"
        }
      ],
      "answer": "D",
      "working": "Each third contains three ninths, so two thirds contains six ninths.",
      "hint": "Count three ninths in each third.",
      "buddyAsk": {
        "ask": "One third of the line is cut into ninths. How many ninths fit in it?",
        "options": [
          {
            "text": "3",
            "right": true,
            "reply": "Yes, 3 ninths in each third. Now, how many thirds is A?"
          },
          {
            "text": "9",
            "right": false,
            "reply": "9 ninths fill the whole line. How many fit in just one third?"
          }
        ]
      }
    },
    {
      "id": "P5-FRAC-08",
      "step": "check",
      "prompt": "Nila writes 3/7 = 9/14. Which check shows why she needs to change her answer?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "The top was trebled, but the bottom was only doubled"
        },
        {
          "id": "B",
          "text": "The bottom must always have one digit"
        },
        {
          "id": "C",
          "text": "Both numbers increased, so the fractions are equal"
        },
        {
          "id": "D",
          "text": "Equivalent fractions always have the same numerator"
        }
      ],
      "answer": "A",
      "working": "The fractions differ because the scale factors are 3 and 2."
    },
    {
      "id": "P5-FRAC-09",
      "step": "check",
      "prompt": "A design uses 10 green tiles out of 15 equal tiles. Write the green fraction in simplest form.",
      "kind": "fraction",
      "answer": "2/3",
      "simplest": true,
      "working": "Divide the number of green tiles and all tiles by 5."
    },
    {
      "id": "P5-FRAC-10",
      "step": "followup",
      "prompt": "Riya marks 4/10 of one string. Jai marks 2/5 of another string of equal length. What does a comparison show?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "Riya marks more because 10 is bigger"
        },
        {
          "id": "B",
          "text": "Jai marks less because 2 is smaller"
        },
        {
          "id": "C",
          "text": "They mark the same length"
        },
        {
          "id": "D",
          "text": "The marks can match only if both strings are folded in half"
        }
      ],
      "answer": "C",
      "working": "4/10 simplifies to 2/5. Equal fractions of equal lengths give equal lengths."
    },
    {
      "id": "P5-FRAC-11",
      "step": "followup",
      "prompt": "A poster says 12/16 of a panel is covered. A model of the panel has four equal sections. How many model sections should be covered?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "One"
        },
        {
          "id": "B",
          "text": "Three"
        },
        {
          "id": "C",
          "text": "Two"
        },
        {
          "id": "D",
          "text": "Four"
        }
      ],
      "answer": "B",
      "working": "Group the 16 equal parts in fours. Three of the four groups are covered."
    }
  ]
};

export const PERIMETER_AND_AREA: NonNullable<Skill["content"]> = {
  "lesson": {
    "goal": "Choose between measuring a boundary and measuring the space inside it.",
    "before": "Length measures along a line. A square unit covers a small flat square. On a grid, follow edges for length and count enclosed squares for area.",
    "idea": "Perimeter is the distance around a shape and uses units such as cm. Area measures the surface inside and uses square units such as cm².",
    "example": "A rectangle 5 cm long and 2 cm wide has 5 + 2 + 5 + 2 = 14 cm around it. Its two rows of five 1 cm² squares cover 10 cm².",
    "picture": "area"
  },
  "startHint": "Imagine what the question needs. A border goes around the edge. Tiles cover the inside.",
  "earlierSkill": "Counting Unit Squares",
  "askYourChild": "We want to put a border of tape around this table. Do we need to know its perimeter or its area?",
  "canAsk": { "english": "What is the difference between area and perimeter?", "hinglish": "Area aur perimeter mein kya farak hai?" },
  "questions": [
    {
      "id": "P5-AREA-01",
      "step": "start",
      "prompt": "Asha is sewing a ribbon along the entire edge of a mat. What does she need to measure?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "Number of corner stitches"
        },
        {
          "id": "B",
          "text": "Area of the mat"
        },
        {
          "id": "C",
          "text": "Perimeter of the mat"
        },
        {
          "id": "D",
          "text": "Thickness of the mat"
        }
      ],
      "answer": "C",
      "working": "The length of ribbon follows the full boundary, which is the perimeter."
    },
    {
      "id": "P5-AREA-02",
      "step": "start",
      "prompt": "Which unit is suitable for the area of a bookmark?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "cm"
        },
        {
          "id": "B",
          "text": "cm²"
        },
        {
          "id": "C",
          "text": "litres"
        },
        {
          "id": "D",
          "text": "minutes"
        }
      ],
      "answer": "B",
      "working": "A bookmark covers a flat surface, so square centimetres suit this measurement."
    },
    {
      "id": "P5-AREA-03",
      "step": "practise",
      "prompt": "What does the perimeter of a closed shape measure?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "The total distance around its boundary"
        },
        {
          "id": "B",
          "text": "The number of squares inside it"
        },
        {
          "id": "C",
          "text": "The amount of colour used"
        },
        {
          "id": "D",
          "text": "The number of corners only"
        }
      ],
      "answer": "A",
      "working": "Perimeter is the total length along the boundary.",
      "wrongNotes": {
        "B": "The squares inside measure area. Trace the outside edge to find perimeter.",
        "D": "Corners alone tell you where edges meet. Measure the lengths between them."
      }
    },
    {
      "id": "P5-AREA-04",
      "step": "practise",
      "prompt": "A photo frame is 9 cm long and 4 cm wide. Find the length of ribbon needed to go once around it. Include the unit cm.",
      "kind": "measure",
      "answer": "26 cm",
      "working": "9 + 4 + 9 + 4 = 26 cm.",
      "hint": "Trace all four edges before adding their lengths."
    },
    {
      "id": "P5-AREA-05",
      "step": "practise",
      "prompt": "A rectangular paper patch has 4 rows of 7 squares. Each square covers 1 cm². Find the area. Include cm² in your answer.",
      "kind": "measure",
      "answer": "28 cm²",
      "working": "Four rows of seven squares cover 28 cm².",
      "hint": "Count squares by multiplying the rows by the squares in each row."
    },
    {
      "id": "P5-AREA-06",
      "step": "apply",
      "prompt": "One rectangle uses twelve equal square tiles in a 3-by-4 arrangement. Another uses the same tiles in a 2-by-6 arrangement without gaps. What stays the same?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "Perimeter only"
        },
        {
          "id": "B",
          "text": "Length of the longer side only"
        },
        {
          "id": "C",
          "text": "Both perimeter and area"
        },
        {
          "id": "D",
          "text": "Area only"
        }
      ],
      "answer": "D",
      "working": "Both use 12 tiles. Their perimeters are 14 and 16 tile-edge lengths."
    },
    {
      "id": "P5-AREA-08",
      "step": "check",
      "prompt": "A builder needs both a fence and paving for a small rectangular courtyard. Which two measurements should they use?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "Area for both"
        },
        {
          "id": "B",
          "text": "Perimeter for both"
        },
        {
          "id": "C",
          "text": "Perimeter for the fence and area for the paving"
        },
        {
          "id": "D",
          "text": "Area for the fence and perimeter for the paving"
        }
      ],
      "answer": "C",
      "working": "The fence follows the boundary. Paving covers the inside."
    },
    {
      "id": "P5-AREA-09",
      "step": "check",
      "prompt": "The side of a square tile is 6 cm. What is its area? Include the unit cm².",
      "kind": "measure",
      "answer": "36 cm²",
      "working": "Area is 6 cm × 6 cm = 36 cm²."
    },
    {
      "id": "P5-AREA-10",
      "step": "followup",
      "prompt": "A 1-by-7 rectangle and a 2-by-6 rectangle are built from 1 cm square tiles. Which statement is true?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "They cover the same area"
        },
        {
          "id": "B",
          "text": "The 2-by-6 rectangle covers more area and both have the same perimeter"
        },
        {
          "id": "C",
          "text": "The 1-by-7 rectangle has the larger perimeter"
        },
        {
          "id": "D",
          "text": "Only the 1-by-7 rectangle has an area"
        }
      ],
      "answer": "B",
      "working": "Each perimeter is 16 cm. The 2-by-6 rectangle covers 12 cm², compared with 7 cm²."
    },
    {
      "id": "P5-AREA-11",
      "step": "followup",
      "prompt": "A student writes ‘area = 15 cm’ for a mosaic that covers fifteen 1 cm² tiles. What should change?",
      "kind": "choice",
      "choices": [
        {
          "id": "A",
          "text": "Write 15 cm²"
        },
        {
          "id": "B",
          "text": "Write 15 litres"
        },
        {
          "id": "C",
          "text": "Double the number to 30 cm"
        },
        {
          "id": "D",
          "text": "Write 15 metres because the number represents distance"
        }
      ],
      "answer": "A",
      "working": "Area counts square units. The amount stays 15 and the unit is cm²."
    }
  ]
};
