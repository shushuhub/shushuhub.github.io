"""Create the public, plain-text forum index at Pages build time."""
import datetime
import json
import subprocess
import sys
import time

PAGE = 'pageInfo { hasNextPage endCursor }'
FIELDS = 'id author { login } body bodyText createdAt isMinimized isAnswer deletedAt url'
REPLIES = f'replies(first: 5) {{ {PAGE} nodes {{ {FIELDS} }} }}'
COMMENTS = f'comments(first: 10) {{ {PAGE} nodes {{ {FIELDS} {REPLIES} }} }}'
QUERY = '''
query($cursor: String) {
  repository(owner: "shushuhub", name: "shushuhub.github.io") {
    isPrivate
    discussionCategories(first: 100) { nodes { name slug } }
    discussions(first: 30, after: $cursor, orderBy: {field: UPDATED_AT, direction: DESC}) {
      %s
      nodes {
        id title body bodyText number createdAt updatedAt closed locked isAnswered
        category { slug } author { login }
        %s
      }
    }
  }
}
''' % (PAGE, COMMENTS)


def query(document, **variables):
    payload = json.dumps({'query': document, 'variables': variables})
    for attempt in range(3):
        result = subprocess.run(['gh', 'api', 'graphql', '--input', '-'],
                                input=payload, text=True, capture_output=True, timeout=90)
        if result.returncode == 0:
            response = json.loads(result.stdout)
            if not response.get('errors'):
                return response['data']
        if attempt < 2:
            time.sleep(2 ** attempt)
    sys.exit('Could not export Discussions. Check the Actions token and API status. ' +
             result.stderr[:300])


def thread(parent, field):
    connection = parent[field]
    while True:
        for node in connection['nodes']:
            if not node or node['isMinimized'] or node['deletedAt']:
                continue
            item = public_fields(node)
            item.update(url=node['url'], isAnswer=node['isAnswer'])
            if field == 'comments':
                item['replies'] = list(thread(node, 'replies'))
            yield item
        info = connection['pageInfo']
        if not info['hasNextPage']:
            break
        kind, extra = ('Discussion', REPLIES) if field == 'comments' else ('DiscussionComment', '')
        more = '''query($id: ID!, $cursor: String!) {
          node(id: $id) { ... on %s {
            %s(first: 50, after: $cursor) { %s nodes { %s %s } }
          } }
        }''' % (kind, field, PAGE, FIELDS, extra)
        connection = query(more, id=parent['id'], cursor=info['endCursor'])['node'][field]


def public_fields(node):
    return dict(author=(node['author'] or {}).get('login') or '已注销用户',
                body=node['bodyText'], markdown=node['body'], createdAt=node['createdAt'])


def export():
    cursor = None
    topics = {}
    while True:
        repo = query(QUERY, cursor=cursor)['repository']
        if repo['isPrivate']:
            sys.exit('Only public repositories can be published.')
        page = repo['discussions']
        for node in page['nodes']:
            topic = public_fields(node)
            for field in ('number', 'title', 'updatedAt', 'closed', 'locked', 'isAnswered'):
                topic[field] = node[field]
            topic.update(category=node['category']['slug'], comments=list(thread(node, 'comments')))
            topics[topic['number']] = topic
        if not page['pageInfo']['hasNextPage']:
            break
        cursor = page['pageInfo']['endCursor']
    return dict(categories=repo['discussionCategories']['nodes'], topics=list(topics.values()),
                synced=datetime.datetime.now(datetime.timezone.utc).isoformat())


if __name__ == '__main__':
    json.dump(export(), sys.stdout, ensure_ascii=False, separators=(',', ':'))
