# Balanced Timeline Generation Example

## For: Dharma Teja Pola

### Input Sources:
1. **Facebook**: "Turning lines of code into a global victory! Team Kanyarasi won RAISE YOGA HACK"
2. **LabLab.ai**: "AI app: Cartify for RAISE YOUR HACK by Dharma Teja Pola"
3. **Instagram**: "Every step carved in courage, every breath taken against the odds"
4. **Facebook**: "Parul University student featured in Team Entrepreneurial"
5. **Google**: "Dharma Teja Pola - Computer Science student at Parul University"
6. **LinkedIn**: "Completed Python certification, JavaScript course"
7. **GitHub**: "Contributed to open source project XYZ"

### Expected AI Output (8-12 Unique Events):

```json
{
  "timeline": [
    {
      "date": "2002",
      "title": "Born in India",
      "description": "Dharma Teja Pola was born",
      "category": "birth"
    },
    {
      "date": "2023",
      "title": "Enrolled at Parul University",
      "description": "Started B.Tech in Computer Science at Parul University",
      "category": "education"
    },
    {
      "date": "2023",
      "title": "Completed Python Programming Certification",
      "description": "Successfully completed Python programming certification course",
      "category": "achievement"
    },
    {
      "date": "2024",
      "title": "Winning Team at RAISE YOGA HACK",
      "description": "Part of Team Kanyarasi that won the RAISE YOGA HACK competition with innovative coding solution",
      "category": "achievement"
    },
    {
      "date": "2024", 
      "title": "Developed Cartify E-commerce Application",
      "description": "Created AI-powered e-commerce application called Cartify as part of hackathon project",
      "category": "career"
    },
    {
      "date": "2024",
      "title": "Featured in Team Entrepreneurial Program",
      "description": "Recognized and featured in Parul University's Team Entrepreneurial program for innovative projects",
      "category": "achievement"
    },
    {
      "date": "2024",
      "title": "Completed JavaScript Full-Stack Course",
      "description": "Successfully completed comprehensive JavaScript and full-stack development course",
      "category": "education"
    },
    {
      "date": "2024",
      "title": "Open Source Contribution to Project XYZ",
      "description": "Made significant contributions to open source project XYZ on GitHub",
      "category": "career"
    }
  ]
}
```

### Key Improvements:

1. **No Duplicates**: RAISE YOGA HACK mentioned in multiple sources → 1 event
2. **Diverse Events**: Education, achievements, projects, skills all represented
3. **Accurate Dates**: Corrected chronologically impossible dates
4. **Rich Context**: Each event has meaningful description and impact
5. **Comprehensive Coverage**: 8 distinct events covering different life aspects

### What Was Merged:
- Multiple mentions of RAISE YOGA HACK → Single comprehensive event
- Multiple mentions of Team Entrepreneurial → Single recognition event
- Multiple mentions of Parul University → Single enrollment event

### What Stayed Separate:
- RAISE YOGA HACK competition vs Cartify app development (related but distinct)
- Python certification vs JavaScript course (different skills)
- University enrollment vs entrepreneurial program (different achievements)
- Hackathon win vs open source contribution (different types of work)

This approach provides a rich, detailed timeline while eliminating redundancy and ensuring chronological accuracy.