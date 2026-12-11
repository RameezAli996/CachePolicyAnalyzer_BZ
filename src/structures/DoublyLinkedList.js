// Doubly linked list with dummy head/tail sentinels.
// Front (after head) = newest, back (before tail) = oldest.
// Every operation is O(1) because we always hold a pointer to the node.

class Node {
  constructor(key) {
    this.key = key;
    this.prev = null;
    this.next = null;
  }
}

class DoublyLinkedList {
  constructor() {
    this.head = new Node(null); // sentinel
    this.tail = new Node(null); // sentinel
    this.head.next = this.tail;
    this.tail.prev = this.head;
  }

  addToFront(node) {
    node.prev = this.head;
    node.next = this.head.next;
    this.head.next.prev = node;
    this.head.next = node;
  }

  remove(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
    node.prev = null;
    node.next = null;
  }

  moveToFront(node) {
    this.remove(node);
    this.addToFront(node);
  }

  // Removes and returns the node at the back (oldest), or null if empty.
  removeLast() {
    const last = this.tail.prev;
    if (last === this.head) return null;
    this.remove(last);
    return last;
  }
}

module.exports = { Node, DoublyLinkedList };
