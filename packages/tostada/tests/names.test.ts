import { describe, expect, it } from 'vitest';
import { deriveNames } from '../lib/core/names.ts';

describe('deriveNames', () => {
  it('splits CamelCase', () => {
    expect(deriveNames('SpaceInvaders')).toEqual({
      snake: 'space_invaders',
      module: 'SpaceInvaders',
      human: 'Space Invaders',
    });
  });

  it('handles single lowercase word', () => {
    expect(deriveNames('acme')).toEqual({
      snake: 'acme',
      module: 'Acme',
      human: 'Acme',
    });
  });

  it('handles single uppercase word', () => {
    expect(deriveNames('ACME')).toEqual({
      snake: 'acme',
      module: 'Acme',
      human: 'Acme',
    });
  });

  it('handles already-snake_case', () => {
    expect(deriveNames('my_app')).toEqual({
      snake: 'my_app',
      module: 'MyApp',
      human: 'My App',
    });
  });

  it('handles hyphens', () => {
    expect(deriveNames('my-app')).toEqual({
      snake: 'my_app',
      module: 'MyApp',
      human: 'My App',
    });
  });

  it('handles mixed with spaces', () => {
    expect(deriveNames('Hello World')).toEqual({
      snake: 'hello_world',
      module: 'HelloWorld',
      human: 'Hello World',
    });
  });

  it('strips non-alphanumeric chars', () => {
    expect(deriveNames('My@App!')).toEqual({
      snake: 'myapp',
      module: 'Myapp',
      human: 'Myapp',
    });
  });

  it('handles acronyms', () => {
    const result = deriveNames('HTMLParser');
    expect(result.snake).toBe('html_parser');
    expect(result.module).toBe('HtmlParser');
    expect(result.human).toBe('Html Parser');
  });
});
