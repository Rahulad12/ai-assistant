import { PdfParserService } from './pdf-parser.service';

describe('PdfParserService', () => {
  let service: PdfParserService;

  beforeEach(() => {
    service = new PdfParserService();
  });

  it('should exist and be injectable', () => {
    expect(service).toBeDefined();
  });
});
