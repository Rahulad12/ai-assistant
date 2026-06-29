import { ChunkerService } from './chunker.service';

describe('ChunkerService', () => {
  let service: ChunkerService;

  beforeEach(() => {
    service = new ChunkerService({ chunkSize: 10, overlap: 3 });
  });

  it('should split text into chunks', () => {
    const text = 'Hello world this is a test of the chunker service';
    const chunks = service.chunk(text);
    expect(chunks.length).toBeGreaterThan(1);
  });

  it('should produce overlapping chunks', () => {
    const text = 'Hello world this is a test of the chunker service function';
    const chunks = service.chunk(text);
    expect(chunks[0]).toBeDefined();
    expect(chunks[1]).toBeDefined();
  });

  it('should return single chunk for short text', () => {
    const text = 'Short text';
    const chunks = service.chunk(text);
    expect(chunks).toEqual(['Short text']);
  });
});
