export const EXAMPLES: Record<string, string> = {
  "Two Sum (hash map)": `def twoSum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        diff = target - n
        if diff in seen:
            return [seen[diff], i]
        seen[n] = i

print(twoSum([2, 7, 11, 15], 9))
`,
  "Binary Search (two pointers)": `def search(nums, target):
    l, r = 0, len(nums) - 1
    while l <= r:
        mid = (l + r) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            l = mid + 1
        else:
            r = mid - 1
    return -1

print(search([-1, 0, 3, 5, 9, 12], 9))
`,
  "Reverse Linked List": `class ListNode:
    def __init__(self, val, next=None):
        self.val = val
        self.next = next

def reverseList(head):
    prev, cur = None, head
    while cur:
        nxt = cur.next
        cur.next = prev
        prev = cur
        cur = nxt
    return prev

head = ListNode(1, ListNode(2, ListNode(3, ListNode(4))))
head = reverseList(head)
`,
  "Max Depth of Binary Tree (recursion)": `class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right

def maxDepth(root):
    if not root:
        return 0
    return 1 + max(maxDepth(root.left), maxDepth(root.right))

root = TreeNode(3, TreeNode(9), TreeNode(20, TreeNode(15), TreeNode(7)))
print(maxDepth(root))
`,
  "Number of Islands (grid DFS)": `def numIslands(grid):
    rows, cols = len(grid), len(grid[0])
    count = 0

    def dfs(r, c):
        if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != "1":
            return
        grid[r][c] = "0"
        dfs(r + 1, c)
        dfs(r - 1, c)
        dfs(r, c + 1)
        dfs(r, c - 1)

    for r in range(rows):
        for c in range(cols):
            if grid[r][c] == "1":
                dfs(r, c)
                count += 1
    return count

grid = [["1", "1", "0"], ["1", "0", "0"], ["0", "0", "1"]]
print(numIslands(grid))
`,
  "Course Schedule (graph DFS)": `def canFinish(numCourses, prerequisites):
    graph = {i: [] for i in range(numCourses)}
    for crs, pre in prerequisites:
        graph[crs].append(pre)
    visiting = set()

    def dfs(crs):
        if crs in visiting:
            return False
        if graph[crs] == []:
            return True
        visiting.add(crs)
        for pre in graph[crs]:
            if not dfs(pre):
                return False
        visiting.remove(crs)
        graph[crs] = []
        return True

    for c in range(numCourses):
        if not dfs(c):
            return False
    return True

print(canFinish(4, [[1, 0], [2, 1], [3, 2]]))
`,
  "Kth Largest (heap)": `import heapq

def kthLargest(nums, k):
    heap = []
    for n in nums:
        heapq.heappush(heap, n)
        if len(heap) > k:
            heapq.heappop(heap)
    return heap[0]

print(kthLargest([3, 2, 1, 5, 6, 4], 2))
`,
  "Trie (insert)": `class TrieNode:
    def __init__(self):
        self.children = {}
        self.end = False

def insert(root, word):
    cur = root
    for ch in word:
        if ch not in cur.children:
            cur.children[ch] = TrieNode()
        cur = cur.children[ch]
    cur.end = True

root = TrieNode()
for w in ["cat", "car", "do"]:
    insert(root, w)
`,
};
