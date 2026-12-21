# Dependency paths (production `--omit=dev`)

## Direct production addition (006D)

| Package | Version | Introduced |
|---------|---------|------------|
| `exceljs` | 4.4.0 | MIRBAH-006D intelligent reports |
| `pdfkit` | 0.21.0 | MIRBAH-006D (no npm audit prod findings) |

## Transitive tree under `exceljs@4.4.0`

```
exceljs@4.4.0 (direct)
├── archiver@5.3.2
│   ├── archiver-utils@2.1.0 → glob@7.2.3
│   └── zip-stream@4.1.1
│       └── archiver-utils@3.0.4 → glob@7.2.3
├── unzipper@0.10.14
│   └── fstream@1.0.12 → rimraf@2.7.1 → glob@7.2.3
└── uuid@8.3.2
```

Evidence: `npm explain` captured in investigation run (2025-12-18).